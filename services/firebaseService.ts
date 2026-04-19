// services/firebaseService.ts
import { doc, setDoc, getDocs, getDoc, deleteDoc, collection, updateDoc, serverTimestamp, collectionGroup, where, query, runTransaction, orderBy, increment, writeBatch, addDoc, onSnapshot, arrayUnion, arrayRemove, limit, QuerySnapshot, DocumentData } from "firebase/firestore";
import { auth, db, storage } from '../firebaseConfig';
import { ref, uploadString, getDownloadURL } from "firebase/storage";
// Fix: Added AdminAnalyticsData to the import from types.ts.
import { Project, ShareData, MarketplaceProject, PendingProject, Review, UserProfileData, Feedback, ReportedReview, ProjectInvitation, PasswordResetRequest, AdminDashboardStats, AdminUser, AdminAnalyticsData, Notification, Announcement, AIConfig, ProjectChatMessage, TopProjectInfo } from '../types';
import { createNewProject } from '../constants';

const getUserId = (): string | null => {
    return auth.currentUser ? auth.currentUser.uid : null;
}
const getUserEmail = (): string | null => {
    return auth.currentUser ? auth.currentUser.email : null;
}

// New function to create a user profile document in Firestore
export const createUserProfile = async (userId: string, email: string, extra?: Partial<UserProfileData>): Promise<void> => {
    const userRef = doc(db, 'users', userId);
    const payload: Partial<UserProfileData> = {
        email,
        // Normalized email for lookups
        // This helps invitations and status checks find Google accounts reliably
        // regardless of case differences.
        emailLower: email.toLowerCase(),
        displayName: extra?.displayName || email.split('@')[0],
        photoURL: extra?.photoURL,
        firstName: extra?.firstName,
        lastName: extra?.lastName,
        phone: extra?.phone,
        address: extra?.address,
        createdAt: serverTimestamp() as any,
        status: 'active',
        isVerified: false,
    };
    await setDoc(userRef, payload, { merge: true });
};

export interface AdminLogEntry {
    id?: string;
    action: string;
    payload: any;
    adminId: string;
    adminEmail: string;
    createdAt: any;
}

export const adminGetLogs = async (max: number = 200): Promise<AdminLogEntry[]> => {
    const q = query(collection(db, 'admin_logs'), orderBy('createdAt', 'desc'), limit(max));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...(d.data() as AdminLogEntry) }));
};

// --- Real-time Collaboration Project Functions ---

// Listen for real-time updates to projects the user is a member of.
export const onProjectsSnapshot = (callback: (projects: Project[]) => void): (() => void) => {
    const userId = getUserId();
    if (!userId) {
        console.warn("User not authenticated for loading projects.");
        callback([]);
        return () => { }; // Return an empty unsubscribe function
    }

    const projectsRef = collection(db, 'projects');
    const q = query(projectsRef, where("memberIds", "array-contains", userId));

    const unsubscribe = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
        const projectList = snapshot.docs.map(doc => doc.data() as Project);
        callback(projectList);
    }, (error) => {
        console.error("Error listening to project snapshots:", error);
    });

    return unsubscribe; // Return the unsubscribe function
};

// A project is now a top-level document, not nested under a user.
export const saveProject = async (project: Project): Promise<void> => {
    const projectRef = doc(db, 'projects', project.id);
    await setDoc(projectRef, project);
};

export const deleteProject = async (projectId: string): Promise<void> => {
    const userId = getUserId();
    if (!userId) throw new Error("User not authenticated for deleting project.");

    // First, check for ownership
    const projectRef = doc(db, 'projects', projectId);
    const projectSnap = await getDoc(projectRef);
    if (!projectSnap.exists() || projectSnap.data().ownerId !== userId) {
        throw new Error("You do not have permission to delete this project.");
    }

    // Delete from marketplace if it exists
    const marketplaceRef = doc(db, 'marketplace_projects', projectId);
    const marketplaceDoc = await getDoc(marketplaceRef);
    if (marketplaceDoc.exists()) {
        await deleteDoc(marketplaceRef);
    }

    await deleteDoc(projectRef);
};

export const updateProject = async (projectId: string, updates: Partial<Project>): Promise<void> => {
    const userId = getUserId();
    if (!userId) throw new Error("User not authenticated for updating project.");

    const projectRef = doc(db, 'projects', projectId);
    await updateDoc(projectRef, updates);
    // If cover image was updated in shareData, keep marketplace copy in sync
    const newCover = (updates as any)?.shareData?.coverImage as string | undefined;
    if (newCover) {
        const marketplaceRef = doc(db, 'marketplace_projects', projectId);
        try { await updateDoc(marketplaceRef, { coverImage: newCover }); } catch { }
    }
};

export const sendProjectChatMessage = async (projectId: string, content: string): Promise<void> => {
    const userId = getUserId();
    const userEmail = getUserEmail();
    if (!userId || !userEmail) throw new Error("User not authenticated.");

    const projectRef = doc(db, 'projects', projectId);

    const newMessage: ProjectChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId,
        userEmail,
        content,
        timestamp: serverTimestamp(),
    };

    await updateDoc(projectRef, {
        projectChat: arrayUnion(newMessage)
    });
};

// Find a user by their email to get their UID.
export const findUserByEmail = async (email: string): Promise<{ uid: string; email: string } | null> => {
    const usersRef = collection(db, 'users');
    const emailLc = (email || '').toLowerCase();
    // Try normalized field first
    let q1 = query(usersRef, where("emailLower", "==", emailLc), limit(1));
    let snap = await getDocs(q1);
    if (snap.empty) {
        // Fallback to legacy field
        const q2 = query(usersRef, where("email", "==", email), limit(1));
        snap = await getDocs(q2);
    }
    if (snap.empty) return null;
    const userDoc = snap.docs[0];
    return { uid: userDoc.id, email: userDoc.data().email };
};

export const inviteUserToProject = async (project: Project, toUserEmail: string): Promise<string> => {
    const fromUserId = getUserId();
    const fromUserEmail = getUserEmail();
    if (!fromUserId || !fromUserEmail) throw new Error("Current user not authenticated.");
    if (fromUserEmail === toUserEmail) throw new Error("You cannot invite yourself.");

    const invitedUser = await findUserByEmail(toUserEmail);
    if (!invitedUser) throw new Error(`User with email ${toUserEmail} not found.`);

    if (project.memberIds.includes(invitedUser.uid)) throw new Error("This user is already a collaborator.");

    const invitation: Omit<ProjectInvitation, 'id'> = {
        projectId: project.id,
        projectName: project.name,
        fromUserId,
        fromUserEmail,
        toUserEmail,
        toUserId: invitedUser.uid,
        status: 'pending',
        createdAt: serverTimestamp(),
    };

    const invitationsRef = collection(db, 'invitations');
    const docRef = await addDoc(invitationsRef, invitation);
    return docRef.id;
};

export const removeCollaborator = async (project: Project, userIdToRemove: string): Promise<void> => {
    const currentUserId = getUserId();
    if (project.ownerId !== currentUserId) throw new Error("Only the project owner can remove collaborators.");
    if (project.ownerId === userIdToRemove) throw new Error("Cannot remove the project owner.");

    const projectRef = doc(db, 'projects', project.id);
    const userToRemoveData = project.collaborators[userIdToRemove];

    // Create a copy of collaborators and delete the key
    const updatedCollaborators = { ...project.collaborators };
    delete updatedCollaborators[userIdToRemove];

    await updateDoc(projectRef, {
        collaborators: updatedCollaborators,
        memberIds: arrayRemove(userIdToRemove)
    });
};

export const onInvitationsSnapshot = (callback: (invitations: ProjectInvitation[]) => void): (() => void) => {
    const userId = getUserId();
    if (!userId) return () => { };

    const invitationsRef = collection(db, 'invitations');
    const q = query(invitationsRef, where("toUserId", "==", userId), where("status", "==", "pending"));

    return onSnapshot(q, (snapshot) => {
        const invitationList = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }) as ProjectInvitation);
        callback(invitationList);
    });
};

export const respondToInvitation = async (invitationId: string, accept: boolean): Promise<void> => {
    const userId = getUserId();
    const userEmail = getUserEmail();
    if (!userId || !userEmail) throw new Error("User not authenticated.");

    const invitationRef = doc(db, 'invitations', invitationId);

    if (accept) {
        await runTransaction(db, async (transaction) => {
            const invitationDoc = await transaction.get(invitationRef);
            if (!invitationDoc.exists()) throw new Error("Invitation not found.");

            const invitationData = invitationDoc.data() as ProjectInvitation;
            const projectRef = doc(db, 'projects', invitationData.projectId);

            // Update project with new collaborator
            transaction.update(projectRef, {
                [`collaborators.${userId}`]: { email: userEmail, role: 'editor' },
                memberIds: arrayUnion(userId)
            });

            // Update invitation status
            transaction.update(invitationRef, { status: 'accepted' });
        });
    } else {
        // Just delete the invitation if declined
        await deleteDoc(invitationRef);
    }
};


// --- Marketplace Functions ---

interface Submission {
    projectId: string;
    projectName: string;
    userId: string;
    userEmail: string;
    category: string;
    description: string;
    submittedAt: any;
}

export const submitProjectForReview = async (project: Project, shareData: Omit<ShareData, 'status' | 'submittedAt'>): Promise<void> => {
    const userId = getUserId();
    if (!userId) throw new Error("User not authenticated.");

    const projectRef = doc(db, 'projects', project.id);
    await updateDoc(projectRef, {
        shareData: { ...project.shareData, ...shareData, status: 'pending', submittedAt: serverTimestamp() }
    });

    const submissionRef = doc(db, 'project_submissions', project.id);
    await setDoc(submissionRef, {
        projectId: project.id,
        projectName: project.name,
        userId: userId,
        userEmail: project.collaborators[userId].email,
        category: shareData.category,
        description: shareData.description,
        submittedAt: serverTimestamp(),
    });
};

export const getMarketplaceProjects = async (): Promise<MarketplaceProject[]> => {
    const marketplaceCol = collection(db, 'marketplace_projects');
    const q = query(marketplaceCol, where("isListed", "==", true));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as MarketplaceProject);
};

// Fix: Updated `cloneMarketplaceProject` to accept and pass the translation function `t` to `createNewProject`.
export const cloneMarketplaceProject = async (projectToClone: MarketplaceProject, options: { includeChat: boolean }, t: (key: string) => string): Promise<void> => {
    const userId = getUserId();
    const userEmail = getUserEmail();
    if (!userId || !userEmail) throw new Error("User not authenticated.");

    // Increment clone counter on original project
    const originalProjectRef = doc(db, 'marketplace_projects', projectToClone.id);
    await updateDoc(originalProjectRef, { cloneCount: increment(1) });

    const newProject = createNewProject(`Copy of ${projectToClone.name}`, userId, userEmail, t);
    newProject.files = projectToClone.files;

    if (options.includeChat) {
        newProject.chatHistory = projectToClone.chatHistory;
    }

    await saveProject(newProject);
};

export const incrementProjectDownloads = async (projectId: string): Promise<void> => {
    const marketplaceRef = doc(db, 'marketplace_projects', projectId);
    await updateDoc(marketplaceRef, {
        downloads: increment(1)
    });
};

// --- Notification Functions ---
export const createNotification = async (userId: string, type: Notification['type'], message: string, link?: string): Promise<void> => {
    const currentUserId = getUserId();
    // Prevent notifications for user's own actions where it doesn't make sense (e.g., reviewing own project)
    if (userId === currentUserId && (type === 'new_review')) {
        return;
    }

    const notificationsRef = collection(db, 'users', userId, 'notifications');
    await addDoc(notificationsRef, {
        userId,
        type,
        message,
        link: link || '',
        isRead: false,
        createdAt: serverTimestamp(),
    });
};

export const onNotificationsSnapshot = (callback: (notifications: Notification[]) => void): (() => void) => {
    const userId = getUserId();
    if (!userId) {
        callback([]);
        return () => { };
    }
    const notificationsRef = collection(db, 'users', userId, 'notifications');
    const q = query(notificationsRef, orderBy('createdAt', 'desc'), limit(50));

    const unsubscribe = onSnapshot(q, (snapshot) => {
        const notificationList = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }) as Notification);
        callback(notificationList);
    }, (error) => {
        console.error("Error listening to notifications:", error);
    });

    return unsubscribe;
};

export const markNotificationAsRead = async (notificationId: string): Promise<void> => {
    const userId = getUserId();
    if (!userId) return;
    const notificationRef = doc(db, 'users', userId, 'notifications', notificationId);
    await updateDoc(notificationRef, { isRead: true });
};

export const markAllNotificationsAsRead = async (): Promise<void> => {
    const userId = getUserId();
    if (!userId) return;
    const notificationsRef = collection(db, 'users', userId, 'notifications');
    const q = query(notificationsRef, where("isRead", "==", false));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach(doc => {
        batch.update(doc.ref, { isRead: true });
    });
    await batch.commit();
};


// --- Marketplace Review Functions ---
export const addReview = async (projectId: string, rating: number, comment: string): Promise<void> => {
    const userId = getUserId();
    const userEmail = getUserEmail();
    if (!userId || !userEmail) throw new Error("User not authenticated to add a review.");

    const marketplaceProjectRef = doc(db, 'marketplace_projects', projectId);
    const reviewCollectionRef = collection(marketplaceProjectRef, 'reviews');

    const existingReviewQuery = query(reviewCollectionRef, where("userId", "==", userId));
    const existingReviewSnapshot = await getDocs(existingReviewQuery);
    if (!existingReviewSnapshot.empty) {
        throw new Error("You have already submitted a review for this project.");
    }

    let projectData: MarketplaceProject | null = null;
    const newReviewRef = doc(reviewCollectionRef);

    await runTransaction(db, async (transaction) => {
        const projectDoc = await transaction.get(marketplaceProjectRef);
        if (!projectDoc.exists()) throw "Project does not exist!";

        projectData = projectDoc.data() as MarketplaceProject;
        const currentReviewCount = projectData.reviewCount || 0;
        const currentTotalRating = (projectData.averageRating || 0) * currentReviewCount;
        const newReviewCount = currentReviewCount + 1;
        const newTotalRating = currentTotalRating + rating;
        const newAverageRating = newTotalRating / newReviewCount;

        const newReview: Review = { id: newReviewRef.id, userId, userEmail, rating, comment, createdAt: serverTimestamp() };
        transaction.set(newReviewRef, newReview);
        transaction.update(marketplaceProjectRef, {
            reviewCount: newReviewCount,
            averageRating: parseFloat(newAverageRating.toFixed(2)),
        });
    });

    if (projectData) {
        // Fix: Explicitly pass undefined for optional 'link' parameter to satisfy strict type checking.
        await createNotification(
            projectData.creatorId,
            'new_review',
            JSON.stringify({ key: 'notifications.newReview', params: { email: userEmail, rating: rating, projectName: projectData.name } }),
            `/marketplace/project/${projectData.id}`
        );
    }
};

export const deleteReview = async (projectId: string, reviewId: string): Promise<void> => {
    const userId = getUserId();
    if (!userId) throw new Error("User not authenticated.");

    const marketplaceProjectRef = doc(db, 'marketplace_projects', projectId);
    const reviewToDeleteRef = doc(db, 'marketplace_projects', projectId, 'reviews', reviewId);

    await runTransaction(db, async (transaction) => {
        const projectDoc = await transaction.get(marketplaceProjectRef);
        const reviewDoc = await transaction.get(reviewToDeleteRef);

        if (!projectDoc.exists() || !reviewDoc.exists()) throw "Project or review not found.";

        const projectData = projectDoc.data();
        const reviewData = reviewDoc.data() as Review;

        if (reviewData.userId !== userId) throw "You don't have permission to delete this review.";

        const currentReviewCount = projectData.reviewCount || 0;
        const currentTotalRating = (projectData.averageRating || 0) * currentReviewCount;
        const newReviewCount = currentReviewCount - 1;
        const newTotalRating = currentTotalRating - reviewData.rating;
        const newAverageRating = newReviewCount > 0 ? newTotalRating / newReviewCount : 0;

        transaction.delete(reviewToDeleteRef);
        transaction.update(marketplaceProjectRef, {
            reviewCount: newReviewCount,
            averageRating: parseFloat(newAverageRating.toFixed(2)),
        });
    });
};

export const getReviewsForProject = async (projectId: string): Promise<Review[]> => {
    const reviewCollectionRef = collection(db, 'marketplace_projects', projectId, 'reviews');
    const q = query(reviewCollectionRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }) as Review);
};

export const addReviewReply = async (projectId: string, reviewId: string, replyText: string): Promise<void> => {
    const reviewRef = doc(db, 'marketplace_projects', projectId, 'reviews', reviewId);
    const reviewSnap = await getDoc(reviewRef);

    if (reviewSnap.exists()) {
        const reviewData = reviewSnap.data() as Review;
        const projectSnap = await getDoc(doc(db, 'marketplace_projects', projectId));
        const projectName = projectSnap.exists() ? projectSnap.data().name : 'your project';

        await updateDoc(reviewRef, { reply: { text: replyText, createdAt: serverTimestamp() } });

        // Fix: Explicitly pass undefined for optional 'link' parameter to satisfy strict type checking.
        await createNotification(
            reviewData.userId,
            'review_reply',
            JSON.stringify({ key: 'notifications.reviewReply', params: { projectName: projectName } }),
            `/marketplace/project/${projectId}`
        );
    }
};

export const reportReview = async (project: MarketplaceProject, review: Review): Promise<void> => {
    const reporterId = getUserId();
    const reporterEmail = getUserEmail();
    if (!reporterId || !reporterEmail) throw new Error("User not authenticated.");

    const reviewRef = doc(db, 'marketplace_projects', project.id, 'reviews', review.id);
    const reportCollectionRef = collection(db, 'reported_reviews');

    const q = query(reportCollectionRef, where("reviewId", "==", review.id), where("reporterId", "==", reporterId));
    if (!(await getDocs(q)).empty) throw new Error("You have already reported this review.");

    const batch = writeBatch(db);
    batch.update(reviewRef, { isReported: true });

    const reportDocRef = doc(reportCollectionRef);
    const newReport: ReportedReview = {
        id: reportDocRef.id,
        projectId: project.id,
        projectName: project.name,
        reviewId: review.id,
        reviewContent: review.comment,
        reporterId: reporterId,
        reporterEmail: reporterEmail,
        reportedAt: serverTimestamp(),
    };
    batch.set(reportDocRef, newReport);
    await batch.commit();
};

// --- User Profile Functions ---
export const getUserProfile = async (userId: string): Promise<UserProfileData | null> => {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);
    return userSnap.exists() ? userSnap.data() as UserProfileData : null;
};

export const getProjectsByCreatorId = async (creatorId: string): Promise<MarketplaceProject[]> => {
    const q = query(collection(db, 'marketplace_projects'), where("creatorId", "==", creatorId), where("isListed", "==", true));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => doc.data() as MarketplaceProject);
};

export const updateUserProfile = async (userId: string, profileData: Partial<UserProfileData>): Promise<void> => {
    // Sanitize to remove undefined/null fields to avoid Firestore errors
    const clean: any = {};
    Object.entries(profileData || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null) clean[k] = v;
    });
    if (clean.email) clean.emailLower = String(clean.email).toLowerCase();
    // Use setDoc with merge so it creates the doc if missing and updates otherwise
    await setDoc(doc(db, 'users', userId), clean, { merge: true });
};

// --- Feedback Function ---
export const submitFeedback = async (type: Feedback['type'], message: string): Promise<void> => {
    const userId = getUserId();
    const userEmail = getUserEmail();
    if (!userId || !userEmail) throw new Error("User not authenticated.");
    await addDoc(collection(db, 'feedback'), {
        userId,
        userEmail,
        type,
        message,
        createdAt: serverTimestamp(),
        status: 'new'
    });
};

// --- AI Config Functions ---
export const getAIConfig = async (): Promise<AIConfig | null> => {
    const configRef = doc(db, 'config', 'gemini');
    const docSnap = await getDoc(configRef);
    return docSnap.exists() ? docSnap.data() as AIConfig : null;
};

// --- Announcement Functions ---
export const getActiveAnnouncements = async (): Promise<Announcement[]> => {
    const q = query(collection(db, 'announcements'), where("isActive", "==", true), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Announcement);
};


// --- Password Reset Chat Functions (for logged-out users) ---
export const requestPasswordResetChat = async (email: string, initialMessage: string): Promise<string> => {
    const userExists = await findUserByEmail(email);
    if (!userExists) {
        throw new Error("No account found with that email address. Please check for typos.");
    }

    const request: Omit<PasswordResetRequest, 'id'> = {
        userEmail: email,
        initialMessage: initialMessage,
        status: 'open',
        createdAt: serverTimestamp(),
        messages: [{
            id: `msg_${Date.now()}`,
            sender: 'user',
            content: initialMessage,
            timestamp: serverTimestamp()
        }]
    };
    const docRef = await addDoc(collection(db, 'password_reset_requests'), request);
    return docRef.id;
};

export const getPasswordResetRequest = async (requestId: string): Promise<PasswordResetRequest | null> => {
    const docRef = doc(db, 'password_reset_requests', requestId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as PasswordResetRequest;
    }
    return null;
};

export const onPasswordResetRequestSnapshot = (
    requestId: string,
    callback: (data: PasswordResetRequest | null, error?: string) => void
): (() => void) => {
    const docRef = doc(db, 'password_reset_requests', requestId);
    const unsubscribe = onSnapshot(docRef,
        (docSnap) => {
            if (docSnap.exists()) {
                callback({ id: docSnap.id, ...docSnap.data() } as PasswordResetRequest);
            } else {
                callback(null);
            }
        },
        (error) => {
            console.error("Password reset listener error:", error);
            callback(null, "Connection to the server was lost or access was denied. Please check your network and try again.");
        }
    );
    return unsubscribe;
};


// --- Admin Functions ---
export const adminGetAIConfig = async (): Promise<AIConfig | null> => {
    return getAIConfig(); // Same function, just called from admin context
};

export const adminUpdateAIConfig = async (config: Partial<AIConfig>): Promise<void> => {
    const configRef = doc(db, 'config', 'gemini');
    await setDoc(configRef, config, { merge: true });
};

export const adminGetAnnouncements = async (): Promise<Announcement[]> => {
    const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Announcement);
};

export const adminCreateAnnouncement = async (message: string): Promise<void> => {
    await addDoc(collection(db, 'announcements'), {
        message,
        isActive: true,
        createdAt: serverTimestamp(),
    });
};

export const adminUpdateAnnouncement = async (id: string, updates: Partial<Announcement>): Promise<void> => {
    await updateDoc(doc(db, 'announcements', id), updates);
};

export const adminDeleteAnnouncement = async (id: string): Promise<void> => {
    await deleteDoc(doc(db, 'announcements', id));
};

export const adminGetFeedback = async (): Promise<Feedback[]> => {
    const q = query(collection(db, 'feedback'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Feedback);
};

export const adminUpdateFeedbackStatus = async (feedbackId: string, status: Feedback['status']): Promise<void> => {
    await updateDoc(doc(db, 'feedback', feedbackId), { status });
};


export const checkUserStatusByEmail = async (email: string): Promise<{ status: string } | null> => {
    const usersRef = collection(db, 'users');
    const emailLc = (email || '').toLowerCase();
    let q1 = query(usersRef, where("emailLower", "==", emailLc), limit(1));
    let snap = await getDocs(q1);
    if (snap.empty) {
        const q2 = query(usersRef, where("email", "==", email), limit(1));
        snap = await getDocs(q2);
    }
    if (snap.empty) return null;
    const userDoc = snap.docs[0];
    const userData = userDoc.data() as UserProfileData;
    return { status: userData.status };
};

export const adminGetPasswordResetRequests = async (): Promise<PasswordResetRequest[]> => {
    const q = query(collection(db, 'password_reset_requests'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as PasswordResetRequest);
};

export const adminSendMessageInResetRequest = async (requestId: string, content: string): Promise<void> => {
    const requestRef = doc(db, 'password_reset_requests', requestId);
    const newMessage = {
        id: `msg_${Date.now()}`,
        sender: 'admin',
        content,
        timestamp: serverTimestamp()
    };
    await updateDoc(requestRef, {
        messages: arrayUnion(newMessage)
    });
};

export const adminUpdateResetRequestStatus = async (requestId: string, status: 'open' | 'closed'): Promise<void> => {
    await updateDoc(doc(db, 'password_reset_requests', requestId), { status });
};

export const adminUpdateUserProfile = async (userId: string, updates: Partial<UserProfileData>): Promise<void> => {
    const userRef = doc(db, 'users', userId);
    if (updates.isVerified === true) {
        const userSnap = await getDoc(userRef);
        if (userSnap.exists() && userSnap.data().isVerified !== true) {
            // Fix: Explicitly pass undefined for optional 'link' parameter to satisfy strict type checking.
            await createNotification(
                userId,
                'account_verified',
                JSON.stringify({ key: 'notifications.accountVerified' }),
                '/profile'
            );
        }
    }
    await updateDoc(userRef, updates);
};

// Fix: Add and export adminUpdateUserProject to allow admins to modify user projects.
export const adminUpdateUserProject = async (projectId: string, updates: Partial<Project>): Promise<void> => {
    const projectRef = doc(db, 'projects', projectId);
    await updateDoc(projectRef, updates);
};

export const adminLoadUserProjects = async (userId: string): Promise<Project[]> => {
    if (!userId) return [];
    const projectsRef = collection(db, 'projects');
    const q = query(projectsRef, where("memberIds", "array-contains", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Project).sort((a, b) => a.name.localeCompare(b.name));
};

export const getPendingSubmissions = async (): Promise<PendingProject[]> => {
    const submissionsCol = collection(db, 'project_submissions');
    const q = query(submissionsCol);
    const querySnapshot = await getDocs(q);

    const pendingProjectsPromises = querySnapshot.docs.map(async (submissionDoc) => {
        const submissionData = submissionDoc.data() as Submission;
        const projectRef = doc(db, 'projects', submissionData.projectId);
        const projectSnap = await getDoc(projectRef);
        if (projectSnap.exists()) {
            return { ...projectSnap.data() as Project, user: { uid: submissionData.userId, email: submissionData.userEmail } };
        }
        return null;
    });
    return (await Promise.all(pendingProjectsPromises)).filter((p): p is PendingProject => p !== null);
};

export const approveSubmission = async (project: Project): Promise<void> => {
    if (!project.shareData) throw new Error("Project has no share data.");

    const marketplaceRef = doc(db, 'marketplace_projects', project.id);
    const userSnap = await getDoc(doc(db, 'users', project.ownerId));
    const userProfile = userSnap.data() as UserProfileData;

    const marketplaceProject: MarketplaceProject = {
        ...project,
        creatorId: project.ownerId,
        creatorEmail: userProfile?.email || 'Unknown',
        approvedAt: serverTimestamp(),
        coverImage: project.shareData?.coverImage,
        reviewCount: 0,
        averageRating: 0,
        downloads: 0,
        isFeatured: false,
        isListed: true,
        creatorIsVerified: userProfile?.isVerified || false,
        cloneCount: 0,
    };
    await setDoc(marketplaceRef, marketplaceProject);

    await updateDoc(doc(db, 'projects', project.id), { 'shareData.status': 'approved', 'shareData.reviewedAt': serverTimestamp() });
    await deleteDoc(doc(db, 'project_submissions', project.id));

    // Fix: Explicitly pass undefined for optional 'link' parameter to satisfy strict type checking.
    await createNotification(
        project.ownerId,
        'project_approved',
        JSON.stringify({ key: 'notifications.projectApproved', params: { projectName: project.name } }),
        `/marketplace/project/${project.id}`
    );
};

export const rejectSubmission = async (projectId: string): Promise<void> => {
    const projectRef = doc(db, 'projects', projectId);
    const projectSnap = await getDoc(projectRef);
    if (projectSnap.exists()) {
        const projectData = projectSnap.data() as Project;
        await updateDoc(projectRef, { 'shareData.status': 'rejected', 'shareData.reviewedAt': serverTimestamp() });
        await deleteDoc(doc(db, 'project_submissions', projectId));

        // Fix: Explicitly pass undefined for optional 'link' parameter to satisfy strict type checking.
        await createNotification(
            projectData.ownerId,
            'project_rejected',
            JSON.stringify({ key: 'notifications.projectRejected', params: { projectName: projectData.name } }),
            '/'
        );
    }
};

export const getReportedReviews = async (): Promise<ReportedReview[]> => {
    const q = query(collection(db, 'reported_reviews'), orderBy('reportedAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as ReportedReview);
};

export const updateMarketplaceProject = async (projectId: string, updates: Partial<MarketplaceProject>): Promise<void> => {
    const userId = getUserId();
    if (!userId) throw new Error("User not authenticated.");

    const projectRef = doc(db, 'projects', projectId);
    const marketplaceRef = doc(db, 'marketplace_projects', projectId);

    // Verify ownership
    const projectSnap = await getDoc(projectRef);
    if (!projectSnap.exists() || projectSnap.data().ownerId !== userId) {
        throw new Error("You do not have permission to edit this project.");
    }

    // Update both documents
    const batch = writeBatch(db);

    // Update main project shareData if provided
    if (updates.shareData) {
        batch.update(projectRef, { shareData: updates.shareData });
    }

    // Update main project name if provided
    if (updates.name) {
        batch.update(projectRef, { name: updates.name });
    }

    // Update marketplace document with denormalized fields
    // Filter out undefined values to avoid Firestore errors
    const marketplaceUpdates: any = {};
    Object.entries(updates).forEach(([key, value]) => {
        if (value !== undefined && key !== 'shareData') {
            marketplaceUpdates[key] = value;
        }
    });

    if (Object.keys(marketplaceUpdates).length > 0) {
        batch.update(marketplaceRef, marketplaceUpdates);
    }

    await batch.commit();
};

export const checkSubdomainAvailability = async (subdomain: string): Promise<boolean> => {
    try {
        const q = query(collection(db, 'projects'), where('subdomain', '==', subdomain));
        const snapshot = await getDocs(q);
        return snapshot.empty;
    } catch (error) {
        console.error("Error checking subdomain:", error);
        return false;
    }
};

export const publishProjectSubdomain = async (projectId: string, subdomain: string): Promise<void> => {
    try {
        const projectRef = doc(db, 'projects', projectId);
        await updateDoc(projectRef, {
            subdomain: subdomain,
            isPublished: true,
            updatedAt: serverTimestamp()
        });
    } catch (error) {
        console.error("Error publishing project:", error);
        throw error;
    }
};

export const getProjectBySubdomain = async (subdomain: string): Promise<Project | null> => {
    try {
        const q = query(collection(db, 'projects'), where('subdomain', '==', subdomain));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
            const docData = snapshot.docs[0].data();
            return { id: snapshot.docs[0].id, ...docData } as Project;
        }
        return null;
    } catch (error) {
        console.error("Error fetching project by subdomain:", error);
        return null;
    }
};

export const adminDeleteReview = async (projectId: string, reviewId: string, reportId: string): Promise<void> => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'marketplace_projects', projectId, 'reviews', reviewId));
    batch.delete(doc(db, 'reported_reviews', reportId));
    await batch.commit();
};

export const adminDismissReport = async (reportId: string, projectId: string, reviewId: string): Promise<void> => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'reported_reviews', reportId));
    batch.update(doc(db, 'marketplace_projects', projectId, 'reviews', reviewId), { isReported: false });
    await batch.commit();
};

// Helper to safely parse dates from Firestore (Timestamp, Date, string, number)
const parseFirestoreDate = (dateField: any): Date | null => {
    if (!dateField) return null;
    if (typeof dateField.toDate === 'function') return dateField.toDate(); // Firestore Timestamp
    if (dateField instanceof Date) return dateField;
    if (typeof dateField === 'string' || typeof dateField === 'number') {
        const d = new Date(dateField);
        return isNaN(d.getTime()) ? null : d;
    }
    return null;
};

export const getAdminDashboardStats = async (): Promise<AdminDashboardStats> => {
    const usersCol = collection(db, 'users');
    const userSnapshot = await getDocs(usersCol);

    let totalProjects = 0;
    const userListPromises = userSnapshot.docs.map(async (userDoc) => {
        const projectsRef = collection(db, 'projects');
        const q = query(projectsRef, where("ownerId", "==", userDoc.id));
        const projectSnapshot = await getDocs(q);
        const projectCount = projectSnapshot.size;
        totalProjects += projectCount;

        const data = userDoc.data() as UserProfileData;
        return {
            uid: userDoc.id,
            email: data.email || data.displayName || 'Anonymous User',
            projectCount: projectCount,
            createdAt: parseFirestoreDate(data.createdAt),
            status: data.status || 'active',
            isVerified: data.isVerified || false,
        };
    });

    const users = await Promise.all(userListPromises);
    return {
        totalUsers: userSnapshot.size,
        totalProjects,
        users: users.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
    };
};

export const deleteAllUserData = async (userId: string): Promise<void> => {
    if (!userId) throw new Error("User ID is required.");

    const batch = writeBatch(db);

    const projectsRef = collection(db, 'projects');
    const q = query(projectsRef, where("ownerId", "==", userId));
    const projectsSnapshot = await getDocs(q);

    projectsSnapshot.docs.forEach((pDoc) => {
        batch.delete(pDoc.ref);
        batch.delete(doc(db, 'marketplace_projects', pDoc.id));
    });

    batch.delete(doc(db, 'users', userId));
    await batch.commit();
};

// --- New Admin Analytics and Management Functions ---

export const getAdminAnalyticsData = async (): Promise<AdminAnalyticsData> => {
    const safeGetDocs = async (colName: string) => {
        try {
            return await getDocs(collection(db, colName));
        } catch (e) {
            console.warn(`Failed to fetch ${colName}`, e);
            // Return a mock snapshot-like object
            return { docs: [], size: 0, empty: true, forEach: () => { } } as any;
        }
    };

    const [usersSnapshot, marketplaceSnapshot, reportsSnapshot, resetsSnapshot, sessionsSnapshot] = await Promise.all([
        safeGetDocs('users'),
        safeGetDocs('marketplace_projects'),
        safeGetDocs('reported_reviews'),
        safeGetDocs('password_reset_requests'),
        safeGetDocs('sessions'),
    ]);

    console.log('DEBUG: Analytics Data Fetch', {
        users: usersSnapshot.size,
        projects: marketplaceSnapshot.size,
        reports: reportsSnapshot.size,
        resets: resetsSnapshot.size,
        sessions: sessionsSnapshot.size
    });

    const users = usersSnapshot.docs.map(doc => doc.data() as UserProfileData);
    const projects = marketplaceSnapshot.docs.map(doc => doc.data() as MarketplaceProject);

    // Process User Growth
    const userGrowthMap = new Map<string, number>();
    users.forEach(user => {
        const date = parseFirestoreDate(user.createdAt);
        if (!date) console.log('DEBUG: Invalid user date', user.createdAt);
        if (date) {
            const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            userGrowthMap.set(month, (userGrowthMap.get(month) || 0) + 1);
        }
    });
    // Ensure last 6 month buckets appear even if zero
    const ensureLastMonths = (map: Map<string, number>, monthsBack: number = 6) => {
        const now = new Date();
        for (let i = monthsBack - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            if (!map.has(key)) map.set(key, 0);
        }
        return map;
    };
    ensureLastMonths(userGrowthMap);
    const userGrowth = Array.from(userGrowthMap.entries()).sort().map(([label, value]) => ({ label, value }));

    // Process Project Growth
    const projectGrowthMap = new Map<string, number>();
    projects.forEach(project => {
        const date = parseFirestoreDate(project.approvedAt);
        if (date) {
            const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            projectGrowthMap.set(month, (projectGrowthMap.get(month) || 0) + 1);
        }
    });
    ensureLastMonths(projectGrowthMap);
    const projectGrowth = Array.from(projectGrowthMap.entries()).sort().map(([label, value]) => ({ label, value }));

    // Process Category Distribution
    const categoryMap = new Map<string, number>();
    projects.forEach(project => {
        const category = project.shareData?.category || 'Other';
        categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
    });
    const categoryDistribution = Array.from(categoryMap.entries()).map(([label, value]) => ({ label, value }));

    // Process reported reviews monthly
    const reportsMap = new Map<string, number>();
    reportsSnapshot.docs.forEach(docSnap => {
        const d: any = docSnap.data();
        const ts = parseFirestoreDate(d.reportedAt);
        if (ts) {
            const key = `${ts.getFullYear()}-${String(ts.getMonth() + 1).padStart(2, '0')}`;
            reportsMap.set(key, (reportsMap.get(key) || 0) + 1);
        }
    });
    ensureLastMonths(reportsMap);
    const reportedReviewsMonthly = Array.from(reportsMap.entries()).sort().map(([label, value]) => ({ label, value }));

    // Process password reset requests monthly
    const resetsMap = new Map<string, number>();
    resetsSnapshot.docs.forEach(docSnap => {
        const d: any = docSnap.data();
        const ts = parseFirestoreDate(d.createdAt);
        if (ts) {
            const key = `${ts.getFullYear()}-${String(ts.getMonth() + 1).padStart(2, '0')}`;
            resetsMap.set(key, (resetsMap.get(key) || 0) + 1);
        }
    });
    ensureLastMonths(resetsMap);
    const resetRequestsMonthly = Array.from(resetsMap.entries()).sort().map(([label, value]) => ({ label, value }));

    // Process Top Projects
    const topRatedProjects = [...projects].sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0)).slice(0, 5).map(p => ({ id: p.id, name: p.name, creatorEmail: p.creatorEmail, value: p.averageRating || 0 }));
    const topDownloadedProjects = [...projects].sort((a, b) => (b.downloads || 0) - (a.downloads || 0)).slice(0, 5).map(p => ({ id: p.id, name: p.name, creatorEmail: p.creatorEmail, value: p.downloads || 0 }));
    const topClonedProjects = [...projects].sort((a, b) => (b.cloneCount || 0) - (a.cloneCount || 0)).slice(0, 5).map(p => ({ id: p.id, name: p.name, creatorEmail: p.creatorEmail, value: p.cloneCount || 0 }));

    // Visitor daily (unique sessions per day)
    const visitorMap = new Map<string, Set<string>>();
    sessionsSnapshot.docs.forEach(d => {
        const data: any = d.data();
        const ts = parseFirestoreDate(data.startAt);
        const anon = data.anonId || d.id;
        if (ts) {
            const key = `${ts.getFullYear()}-${String(ts.getMonth() + 1).padStart(2, '0')}-${String(ts.getDate()).padStart(2, '0')}`;
            const set = visitorMap.get(key) || new Set<string>();
            set.add(anon);
            visitorMap.set(key, set);
        }
    });
    // Ensure last 14 days
    const ensureLastDays = (days: number = 14) => {
        const map = new Map<string, number>();
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            map.set(key, visitorMap.get(key)?.size || 0);
        }
        return map;
    };
    const visitorDaily = Array.from(ensureLastDays().entries()).map(([label, value]) => ({ label, value }));

    // KPIs summary
    const totalUsers = users.length;
    const totalMarketplace = projects.length;
    const totalDownloads = projects.reduce((sum, p) => sum + (p.downloads || 0), 0);
    const avgRating = projects.length ? (projects.reduce((sum, p) => sum + (p.averageRating || 0), 0) / projects.length) : 0;
    const openResetRequests = resetsSnapshot.docs.filter(d => (d.data() as any).status === 'open').length;
    const reportedCount = reportsSnapshot.size;
    const kpis = [
        { label: 'Total Users', value: totalUsers },
        { label: 'Marketplace Projects', value: totalMarketplace },
        { label: 'Total Downloads', value: totalDownloads },
        { label: 'Avg Rating', value: parseFloat(avgRating.toFixed(2)) },
        { label: 'Open Reset Requests', value: openResetRequests },
        { label: 'Reported Reviews', value: reportedCount },
    ];

    return { kpis, userGrowth, projectGrowth, reportedReviewsMonthly, resetRequestsMonthly, visitorDaily, categoryDistribution, topRatedProjects, topDownloadedProjects, topClonedProjects };
};

export const adminGetMarketplaceProjects = async (): Promise<MarketplaceProject[]> => {
    const snapshot = await getDocs(collection(db, 'marketplace_projects'));
    return snapshot.docs.map(doc => doc.data() as MarketplaceProject);
};

export const adminUpdateMarketplaceProject = async (projectId: string, updates: Partial<MarketplaceProject>): Promise<void> => {
    await updateDoc(doc(db, 'marketplace_projects', projectId), updates);
};

export const adminDeleteMarketplaceProject = async (projectId: string): Promise<void> => {
    await deleteDoc(doc(db, 'marketplace_projects', projectId));
    // Also mark the original project as no longer approved
    await updateDoc(doc(db, 'projects', projectId), { 'shareData.status': 'none' });
};

// --- Admin Audit Logging ---
export const adminLog = async (action: string, payload: any): Promise<void> => {
    try {
        await addDoc(collection(db, 'admin_logs'), {
            action,
            payload,
            adminId: auth.currentUser?.uid || 'unknown',
            adminEmail: auth.currentUser?.email || '',
            createdAt: serverTimestamp(),
        });
    } catch (e) {
        // Non-fatal: do not throw to avoid breaking UX
        console.warn('Failed to write admin log', e);
    }
};

// --- Analytics Seeding ---
export const seedAnalyticsData = async (): Promise<void> => {
    const batch = writeBatch(db);
    const now = new Date();

    // 1. Seed Users (last 6 months)
    for (let i = 0; i < 50; i++) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - Math.floor(Math.random() * 180));
        const uid = `mock_user_${Date.now()}_${i}`;
        const userRef = doc(db, 'users', uid);
        batch.set(userRef, {
            email: `user${i}@example.com`,
            emailLower: `user${i}@example.com`,
            createdAt: date,
            status: Math.random() > 0.9 ? 'suspended' : 'active',
            isVerified: Math.random() > 0.7,
            displayName: `User ${i}`
        });
    }

    // 2. Seed Projects (last 6 months)
    for (let i = 0; i < 30; i++) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - Math.floor(Math.random() * 180));
        const pid = `mock_project_${Date.now()}_${i}`;
        const projectRef = doc(db, 'marketplace_projects', pid);
        batch.set(projectRef, {
            id: pid,
            name: `Project ${i}`,
            creatorEmail: `creator${i}@example.com`,
            approvedAt: date,
            averageRating: (Math.random() * 2) + 3, // 3 to 5 stars
            downloads: Math.floor(Math.random() * 1000),
            cloneCount: Math.floor(Math.random() * 500),
            shareData: { category: ['Game', 'Tool', 'Education', 'Social'][Math.floor(Math.random() * 4)] },
            isListed: true
        });
    }

    // 3. Seed Sessions (Visitors - last 30 days)
    for (let i = 0; i < 200; i++) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - Math.floor(Math.random() * 30));
        const sid = `mock_session_${Date.now()}_${i}`;
        const sessionRef = doc(db, 'sessions', sid);
        batch.set(sessionRef, {
            anonId: `anon_${i}`,
            startAt: date,
            lastActive: date,
            durationSecs: Math.floor(Math.random() * 600)
        });
    }

    // 4. Seed Reported Reviews
    for (let i = 0; i < 10; i++) {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - Math.floor(Math.random() * 60));
        const rid = `mock_report_${Date.now()}_${i}`;
        const reportRef = doc(db, 'reported_reviews', rid);
        batch.set(reportRef, {
            id: rid,
            projectId: `mock_project_${i}`,
            projectName: `Project ${i}`,
            reviewId: `review_${i}`,
            reviewContent: "This is a spam review.",
            reporterId: `reporter_${i}`,
            reporterEmail: `reporter${i}@example.com`,
            reportedAt: date
        });
    }

    await batch.commit();
};

export const clearAnalyticsData = async (): Promise<void> => {
    const batch = writeBatch(db);
    let count = 0;

    const deleteMockDocs = async (colName: string, prefix: string) => {
        const snapshot = await getDocs(collection(db, colName));
        snapshot.docs.forEach(doc => {
            if (doc.id.startsWith(prefix)) {
                batch.delete(doc.ref);
                count++;
            }
        });
    };

    await deleteMockDocs('users', 'mock_user_');
    await deleteMockDocs('marketplace_projects', 'mock_project_');
    await deleteMockDocs('sessions', 'mock_session_');
    await deleteMockDocs('reported_reviews', 'mock_report_');

    if (count > 0) {
        await batch.commit();
    }
};

export const getTopProjects = async (limitCount: number = 3): Promise<TopProjectInfo[]> => {
    try {
        // Try optimized query first
        const q = query(
            collection(db, 'marketplace_projects'),
            where('isListed', '==', true),
            orderBy('averageRating', 'desc'),
            limit(limitCount)
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => {
            const data = doc.data() as MarketplaceProject;
            return {
                id: doc.id,
                name: data.name,
                value: data.averageRating || 0,
                creatorEmail: data.creatorEmail,
                label: data.shareData?.category?.[0] || 'App',
                coverImage: data.coverImage
            };
        });
    } catch (e: any) {
        // Fallback for missing index: Fetch all listed and sort client-side
        if (e.code === 'failed-precondition' || e.message?.includes('index')) {
            console.warn("Missing Firebase Index. Falling back to client-side sorting. Please create the index using the link in the console.");
            try {
                const qFallback = query(
                    collection(db, 'marketplace_projects'),
                    where('isListed', '==', true)
                );
                const snapshot = await getDocs(qFallback);
                const allProjects = snapshot.docs.map(doc => {
                    const data = doc.data() as MarketplaceProject;
                    return {
                        id: doc.id,
                        name: data.name,
                        value: data.averageRating || 0,
                        creatorEmail: data.creatorEmail,
                        label: data.shareData?.category?.[0] || 'App',
                        coverImage: data.coverImage
                    };
                });
                // Sort by value (rating) desc and take top N
                return allProjects.sort((a, b) => b.value - a.value).slice(0, limitCount);
            } catch (fallbackError) {
                console.error("Error in fallback fetching:", fallbackError);
                return [];
            }
        }
        console.error("Error fetching top projects:", e);
        return [];
    }
};

export const logSystemError = async (error: any, context: any) => {
    try {
        const errorLog = {
            timestamp: new Date().toISOString(),
            userId: auth.currentUser?.uid || 'anonymous',
            userEmail: auth.currentUser?.email || 'anonymous',
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : null,
            context: context,
            userAgent: navigator.userAgent
        };
        await addDoc(collection(db, 'system_errors'), errorLog);
    } catch (loggingError) {
        console.error("Failed to log system error:", loggingError);
    }
};

// --- Mobile Preview (Firestore Database - Free Tier Friendly) ---
export const uploadMobilePreview = async (projectId: string, htmlContent: string): Promise<string> => {
    const userId = getUserId();
    if (!userId) throw new Error("User must be logged in to generate mobile preview.");

    // Save HTML to Firestore 'mobile_previews' collection
    // This bypasses Firebase Storage requirements and works on the free plan.
    const previewRef = doc(db, 'mobile_previews', projectId);

    // We store the HTML string. Firestore limits docs to 1MB, which is plenty for most bundled single-page previews.
    await setDoc(previewRef, {
        html: htmlContent,
        updatedAt: serverTimestamp(),
        userId: userId
    });

    // Return the URL to our own app's preview viewer
    const baseUrl = window.location.origin;
    return `${baseUrl}/preview/${projectId}`;
};
