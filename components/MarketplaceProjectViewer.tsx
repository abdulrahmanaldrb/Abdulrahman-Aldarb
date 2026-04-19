import React, { useState, useEffect, useRef } from 'react';
import { MarketplaceProject, Review, ProjectFile } from '../types';
import { XMarkIcon, StarIcon, ArrowDownTrayIcon, ChatBubbleLeftRightIcon, CodeBracketIcon, EyeIcon, LockClosedIcon, PencilSquareIcon, CheckBadgeIcon } from './icons';
import { useApp } from '../context/AppContext';
import { getReviewsForProject, addReview, deleteReview, addReviewReply, reportReview, cloneMarketplaceProject, incrementProjectDownloads } from '../services/firebaseService';
import ChatPanel from './ChatPanel';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import EditProjectModal from './EditProjectModal';
import Workspace from './Workspace';
import Preview from './Preview';

interface MarketplaceProjectViewerProps {
    project: MarketplaceProject;
    onClose: () => void;
    currentUserId?: string;
    onViewProfile?: (userId: string) => void;
}

const MarketplaceProjectViewer: React.FC<MarketplaceProjectViewerProps> = ({ project: initialProject, onClose, currentUserId, onViewProfile }) => {
    const { t } = useApp();
    const [project, setProject] = useState(initialProject);
    const [currentPreviewPath, setCurrentPreviewPath] = useState<string | null>(null);

    // Update project state when initialProject prop changes
    useEffect(() => {
        setProject(initialProject);
    }, [initialProject]);

    // Ensure preview path is set
    useEffect(() => {
        if (project.files.length > 0) {
            // If current path is invalid or null, reset it
            const fileExists = currentPreviewPath && project.files.some(f => f.name === currentPreviewPath);
            if (!currentPreviewPath || !fileExists) {
                const indexFile = project.files.find(f => f.name === 'index.html');
                setCurrentPreviewPath(indexFile ? indexFile.name : project.files[0].name);
            }
        }
    }, [project.files, currentPreviewPath]);

    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data && event.data.type === 'navigate') {
                const path = event.data.path;
                const cleanPath = path.startsWith('/') ? path.substring(1) : path;
                const file = project.files.find(f => f.name === cleanPath);
                if (file) {
                    setCurrentPreviewPath(file.name);
                }
            }
        };
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [project.files]);
    const [activeTab, setActiveTab] = useState<'reviews' | 'preview' | 'code' | 'chat'>('reviews');
    const [reviews, setReviews] = useState<Review[]>([]);
    const [userRating, setUserRating] = useState(0);
    const [userComment, setUserComment] = useState('');
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);
    const [replyText, setReplyText] = useState<{ [key: string]: string }>({});
    const [isCloning, setIsCloning] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    // Chat Sidebar State
    const [chatWidth, setChatWidth] = useState(350);
    const isResizingChat = useRef(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const iframeRef = useRef<HTMLIFrameElement>(null);

    // Workspace State
    const [selectedFile, setSelectedFile] = useState<string | null>(null);

    useEffect(() => {
        loadReviews();
        if (project.files.length > 0 && !selectedFile) {
            setSelectedFile(project.files[0].name);
        }
    }, [project.id]);

    const loadReviews = async () => {
        const fetchedReviews = await getReviewsForProject(project.id);
        setReviews(fetchedReviews);
    };

    const handleAddReview = async () => {
        if (userRating === 0) return;
        setIsSubmittingReview(true);
        try {
            await addReview(project.id, userRating, userComment);
            setUserRating(0);
            setUserComment('');
            await loadReviews();
        } catch (error) {
            console.error("Failed to add review:", error);
            alert(t('common.error'));
        } finally {
            setIsSubmittingReview(false);
        }
    };

    const handleDeleteReview = async (reviewId: string) => {
        if (!confirm(t('common.confirmDelete'))) return;
        try {
            await deleteReview(project.id, reviewId);
            await loadReviews();
        } catch (error) {
            console.error("Failed to delete review:", error);
        }
    };

    const handleReply = async (reviewId: string) => {
        if (!replyText[reviewId]) return;
        try {
            await addReviewReply(project.id, reviewId, replyText[reviewId]);
            setReplyText(prev => ({ ...prev, [reviewId]: '' }));
            await loadReviews();
        } catch (error) {
            console.error("Failed to reply:", error);
        }
    };

    const handleReport = async (review: Review) => {
        if (!confirm(t('marketplace.viewer.confirmReport'))) return;
        try {
            await reportReview(project, review);
            alert(t('marketplace.viewer.reportSuccess'));
        } catch (error: any) {
            alert(error.message);
        }
    };

    const handleClone = async () => {
        setIsCloning(true);
        try {
            const includeChat = project.shareData?.permissions.clonePermission === 'files_and_chat';
            await cloneMarketplaceProject(project, { includeChat }, t);
            alert(t('marketplace.viewer.cloneSuccess'));
        } catch (error) {
            console.error("Clone failed:", error);
            alert(t('common.error'));
        } finally {
            setIsCloning(false);
        }
    };

    const handleDownload = async () => {
        setIsDownloading(true);
        try {
            const zip = new JSZip();
            project.files.forEach(file => {
                zip.file(file.name, file.content);
            });
            const content = await zip.generateAsync({ type: "blob" });
            saveAs(content, `${project.name}.zip`);
            await incrementProjectDownloads(project.id);
        } catch (error) {
            console.error("Download failed:", error);
            alert(t('common.error'));
        } finally {
            setIsDownloading(false);
        }
    };

    const handleProjectUpdate = () => {
        setIsEditModalOpen(false);
        onClose();
    };

    // Workspace Handlers
    const handleFileContentChange = (fileName: string, newContent: string) => {
        setProject(prev => ({
            ...prev,
            files: prev.files.map(f => f.name === fileName ? { ...f, content: newContent } : f)
        }));
    };

    const handleCreateFile = (fileName: string) => {
        if (project.files.some(f => f.name === fileName)) {
            alert("File already exists");
            return;
        }
        const newFile: ProjectFile = {
            name: fileName,
            language: fileName.split('.').pop() || 'text',
            content: ''
        };
        setProject(prev => ({
            ...prev,
            files: [...prev.files, newFile]
        }));
        setSelectedFile(fileName);
    };

    const handleDeleteFile = (fileName: string) => {
        if (!confirm(`Delete ${fileName}?`)) return;
        setProject(prev => ({
            ...prev,
            files: prev.files.filter(f => f.name !== fileName)
        }));
        if (selectedFile === fileName) {
            setSelectedFile(null);
        }
    };

    // Chat Resizing Logic
    const startResizingChat = (e: React.MouseEvent) => {
        e.preventDefault();
        isResizingChat.current = true;
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isResizingChat.current || !containerRef.current) return;

            const containerRect = containerRef.current.getBoundingClientRect();
            const relativeX = e.clientX - containerRect.left;

            const constrainedWidth = Math.max(250, Math.min(relativeX, 600));
            setChatWidth(constrainedWidth);
        };

        const handleMouseUp = () => {
            isResizingChat.current = false;
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        };
    }, []);

    const isOwner = currentUserId === project.creatorId;
    const canDownload = project.shareData?.permissions.allowDownload ?? true;
    const clonePermission = project.shareData?.permissions.clonePermission || 'files_only';
    const canClone = clonePermission !== 'none';

    const tabs = [
        { id: 'reviews', label: t('marketplace.viewer.overviewReviews'), icon: StarIcon },
        { id: 'preview', label: t('marketplace.viewer.preview'), icon: EyeIcon },
        { id: 'code', label: t('marketplace.viewer.code'), icon: CodeBracketIcon },
        { id: 'chat', label: t('marketplace.viewer.chat'), icon: ChatBubbleLeftRightIcon },
    ] as const;

    return (
        <div ref={containerRef} className="flex h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white font-sans overflow-hidden">
            {/* Chat Sidebar (Resizable) */}
            {activeTab === 'chat' && (
                <>
                    <div style={{ width: chatWidth }} className="flex-shrink-0 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 transition-none">
                        <ChatPanel
                            messages={project.chatHistory || []}
                            isLoading={false}
                            onSubmit={() => { }}
                            onSuggestionClick={() => { }}
                            onFileSelect={() => { }}
                            activeProjectName={project.name}
                            onOpenDrawerRequest={() => { }}
                            onLogout={() => { }}
                            userEmail={null}
                            isChatDisabled={true}
                            onCritiqueRequest={() => { }}
                            onStopGeneration={() => { }}
                        />
                    </div>
                    <div
                        onMouseDown={startResizingChat}
                        className="w-1 bg-gray-200 dark:bg-gray-700 hover:bg-blue-500 cursor-col-resize flex-shrink-0 transition-colors z-10"
                    />
                </>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 bg-gray-50 dark:bg-gray-900">
                {/* Header */}
                <header className="flex-shrink-0 glass border-b border-gray-200/50 dark:border-gray-700/50 h-16 flex items-center justify-between px-4 z-20">
                    <div className="flex items-center gap-4">
                        <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
                            <XMarkIcon className="w-6 h-6 text-gray-500" />
                        </button>
                        <div>
                            <h2 className="text-lg font-bold bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                                {project.name}
                            </h2>
                            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-medium">
                                    {project.shareData?.category}
                                </span>
                                <span>by {project.creatorEmail}</span>
                                {project.creatorIsVerified && <CheckBadgeIcon className="w-3 h-3 text-blue-500" title="Verified Creator" />}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex items-center bg-gray-100/50 dark:bg-gray-800/50 p-1 rounded-xl backdrop-blur-sm mr-4">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === tab.id
                                        ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                        }`}
                                >
                                    <tab.icon className="w-4 h-4" />
                                    <span className="hidden md:inline">{tab.label}</span>
                                </button>
                            ))}
                        </div>

                        {isOwner && (
                            <button
                                onClick={() => setIsEditModalOpen(true)}
                                className="btn-ghost text-gray-600 dark:text-gray-300"
                                title={t('common.edit') || "Edit"}
                            >
                                <PencilSquareIcon className="w-5 h-5" />
                            </button>
                        )}

                        {canDownload ? (
                            <button
                                onClick={handleDownload}
                                disabled={isDownloading}
                                className="btn-modern bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                            >
                                <ArrowDownTrayIcon className="w-5 h-5" />
                                <span className="hidden sm:inline">{t('marketplace.viewer.download')}</span>
                            </button>
                        ) : (
                            <div className="p-2 text-gray-400" title={t('publish.downloadDisabled')}>
                                <LockClosedIcon className="w-5 h-5" />
                            </div>
                        )}

                        {canClone ? (
                            <button
                                onClick={handleClone}
                                disabled={isCloning}
                                className="btn-modern bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 border-none"
                            >
                                <CodeBracketIcon className="w-5 h-5" />
                                <span className="hidden sm:inline">{t('marketplace.viewer.clone')}</span>
                            </button>
                        ) : (
                            <div className="p-2 text-gray-400" title={t('publish.cloneNone')}>
                                <LockClosedIcon className="w-5 h-5" />
                            </div>
                        )}
                    </div>
                </header>

                {/* Content Area */}
                <div className="flex-1 overflow-hidden relative">
                    {activeTab === 'reviews' && (
                        <div className="h-full overflow-y-auto p-6 animate-fadeIn">
                            <div className="max-w-4xl mx-auto space-y-8">
                                {/* Project Description & Cover */}
                                <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                                    {project.coverImage && (
                                        <img src={project.coverImage} alt={project.name} className="w-full h-64 object-cover rounded-xl mb-6" />
                                    )}
                                    <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">{t('marketplace.viewer.about')}</h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                                        {project.shareData?.description}
                                    </p>
                                </div>

                                {/* Reviews Section */}
                                <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                                    <h3 className="text-xl font-bold mb-6 text-gray-900 dark:text-white flex items-center gap-2">
                                        {t('marketplace.viewer.reviews')}
                                        <span className="text-sm font-normal text-gray-500">({reviews.length})</span>
                                    </h3>

                                    {/* Add Review Form */}
                                    {!isOwner && (
                                        <div className="mb-8 bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl">
                                            <h4 className="font-semibold mb-3 text-sm text-gray-700 dark:text-gray-300">{t('marketplace.viewer.writeReview')}</h4>
                                            <div className="flex items-center gap-1 mb-3">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <button
                                                        key={star}
                                                        onClick={() => setUserRating(star)}
                                                        className={`p-1 transition-colors ${userRating >= star ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600 hover:text-yellow-200'}`}
                                                    >
                                                        <StarIcon className="w-6 h-6" />
                                                    </button>
                                                ))}
                                            </div>
                                            <textarea
                                                value={userComment}
                                                onChange={(e) => setUserComment(e.target.value)}
                                                placeholder={t('marketplace.viewer.reviewPlaceholder')}
                                                className="w-full p-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm mb-3"
                                                rows={3}
                                            />
                                            <button
                                                onClick={handleAddReview}
                                                disabled={isSubmittingReview || userRating === 0}
                                                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                            >
                                                {isSubmittingReview ? t('common.submitting') : t('marketplace.viewer.submitReview')}
                                            </button>
                                        </div>
                                    )}

                                    {/* Reviews List */}
                                    <div className="space-y-6">
                                        {reviews.map((review) => (
                                            <div key={review.id} className="border-b border-gray-100 dark:border-gray-700 last:border-0 pb-6 last:pb-0">
                                                <div className="flex justify-between items-start mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs">
                                                            {review.userEmail[0].toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <div className="text-sm font-medium text-gray-900 dark:text-white">{review.userEmail.split('@')[0]}</div>
                                                            <div className="flex text-yellow-400">
                                                                {[...Array(5)].map((_, i) => (
                                                                    <StarIcon key={i} className={`w-3 h-3 ${i < review.rating ? 'fill-current' : 'text-gray-300 dark:text-gray-600'}`} />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <span className="text-xs text-gray-400">
                                                        {review.createdAt?.toDate().toLocaleDateString()}
                                                    </span>
                                                </div>

                                                <p className="text-gray-600 dark:text-gray-300 text-sm mb-3 pl-10">{review.comment}</p>

                                                {/* Actions */}
                                                <div className="pl-10 flex gap-4 text-xs">
                                                    {currentUserId === review.userId && (
                                                        <button onClick={() => handleDeleteReview(review.id)} className="text-red-500 hover:text-red-600 font-medium">
                                                            {t('common.delete')}
                                                        </button>
                                                    )}
                                                    <button onClick={() => handleReport(review)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                                                        {t('marketplace.viewer.report')}
                                                    </button>
                                                </div>

                                                {/* Reply Section (Owner Only) */}
                                                {isOwner && !review.reply && (
                                                    <div className="mt-3 pl-10">
                                                        <div className="flex gap-2">
                                                            <input
                                                                type="text"
                                                                value={replyText[review.id] || ''}
                                                                onChange={(e) => setReplyText(prev => ({ ...prev, [review.id]: e.target.value }))}
                                                                placeholder="Reply to this review..."
                                                                className="flex-1 px-3 py-1.5 text-xs rounded-md bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                                            />
                                                            <button
                                                                onClick={() => handleReply(review.id)}
                                                                className="px-3 py-1.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs rounded-md hover:bg-gray-200 dark:hover:bg-gray-600"
                                                            >
                                                                Reply
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Display Reply */}
                                                {review.reply && (
                                                    <div className="mt-3 ml-10 bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border border-blue-100 dark:border-blue-800/30">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span className="text-xs font-bold text-blue-700 dark:text-blue-300">Creator Response</span>
                                                            <span className="text-[10px] text-blue-400 dark:text-blue-500">
                                                                {review.reply.createdAt?.toDate().toLocaleDateString()}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-blue-800 dark:text-blue-200">{review.reply.text}</p>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                        {reviews.length === 0 && (
                                            <div className="text-center py-8 text-gray-500 dark:text-gray-400 text-sm">
                                                {t('marketplace.viewer.noReviews')}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ... existing code ... */}

                    {activeTab === 'preview' && (
                        <div className="h-full bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden animate-fadeIn">
                            <Preview
                                files={project.files}
                                currentPath={currentPreviewPath || project.files.find(f => f.name === 'index.html')?.name || project.files[0]?.name || null}
                                iframeRef={iframeRef}
                                refreshKey={0}
                                isMobile={false}
                            />
                        </div>
                    )}

                    {activeTab === 'code' && (
                        <div className="h-full bg-gray-900 shadow-sm border border-gray-800 overflow-hidden animate-fadeIn">
                            <Workspace
                                files={project.files}
                                selectedFile={selectedFile}
                                onFileSelect={setSelectedFile}
                                onFileContentChange={handleFileContentChange}
                                onCreateFile={isOwner ? handleCreateFile : undefined}
                                onDeleteFile={isOwner ? handleDeleteFile : undefined}
                                readOnly={!isOwner}
                            />
                        </div>
                    )}

                    {activeTab === 'chat' && (
                        <div className="h-full bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden animate-fadeIn">
                            <Preview
                                files={project.files}
                                currentPath={currentPreviewPath || project.files.find(f => f.name === 'index.html')?.name || project.files[0]?.name || null}
                                iframeRef={iframeRef}
                                refreshKey={0}
                                isMobile={false}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Edit Modal */}
            <EditProjectModal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                project={project}
                onUpdate={handleProjectUpdate}
                showToast={(msg) => alert(msg)}
            />
        </div>
    );
};

export default MarketplaceProjectViewer;
