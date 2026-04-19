// components/AdminPanel.tsx
// Fix: Changed React import to namespace import to resolve JSX type errors.
import * as React from 'react';
import { useApp } from '../context/AppContext';
// Fix: Import PendingProject type from types.ts instead of firebaseService.ts.
// Fix: Removed AdminDashboardStats import from firebaseService as it is defined in types.ts.
import { getAdminDashboardStats, getPendingSubmissions, adminLoadUserProjects, getReportedReviews, adminDeleteReview, adminDismissReport, adminGetPasswordResetRequests, adminSendMessageInResetRequest, adminUpdateResetRequestStatus, adminUpdateUserProfile, getUserProfile, adminGetFeedback, adminUpdateFeedbackStatus, adminGetAnnouncements, adminCreateAnnouncement, adminUpdateAnnouncement, adminDeleteAnnouncement, adminGetAIConfig, adminUpdateAIConfig, adminLog, adminGetLogs } from '../services/firebaseService';
// Fix: Imported ArrowLeftIcon to resolve missing component error.
import { LoadingSpinner, LogOutIcon, UsersIcon, FolderIcon, RefreshIcon, CheckBadgeIcon, XMarkIcon, StoreIcon, FlagIcon, TrashIcon, CheckIcon, KeyIcon, ArrowLeftIcon, LightBulbIcon, ExclamationTriangleIcon } from './icons';
import { requestPasswordResetEmail } from '../services/authService';
// Fix: Imported AdminDashboardStats from types.ts where it is defined.
import { Project, PendingProject, ReportedReview, PasswordResetRequest, AdminUser, UserProfileData, AdminDashboardStats, Feedback, Announcement, AIConfig } from '../types';
import AdminProjectViewer from './AdminProjectViewer';
import ManageUserModal from './ManageUserModal';
import AnalyticsDashboard from './AnalyticsDashboard';
import MarketplaceManagement from './MarketplaceManagement';
import AdminSidebar from './AdminSidebar';
import StatCard from './StatCard';
import UserStatusBadge from './UserStatusBadge';
import { AdminView } from '../types';



interface AdminPanelProps {
    onLogout: () => void;
}



const AdminPanel: React.FC<AdminPanelProps> = ({ onLogout }) => {
    const { t } = useApp();
    const [view, setView] = React.useState<AdminView>('dashboard');
    const [stats, setStats] = React.useState<AdminDashboardStats | null>(null);
    const [pending, setPending] = React.useState<PendingProject[]>([]);
    const [reports, setReports] = React.useState<ReportedReview[]>([]);
    const [passwordRequests, setPasswordRequests] = React.useState<PasswordResetRequest[]>([]);
    const [feedback, setFeedback] = React.useState<Feedback[]>([]);
    const [announcements, setAnnouncements] = React.useState<Announcement[]>([]);
    const [aiConfig, setAiConfig] = React.useState<AIConfig | null>(null);
    const [adminLogs, setAdminLogs] = React.useState<any[]>([]);
    const [isLoading, setIsLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [toast, setToast] = React.useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

    const [selectedUser, setSelectedUser] = React.useState<AdminUser | null>(null);
    const [userProjects, setUserProjects] = React.useState<Project[]>([]);

    const [selectedProject, setSelectedProject] = React.useState<Project | null>(null);
    // Fix: Corrected the type definition for useState. The `| null` was outside the generic angle brackets.
    const [selectedProjectContext, setSelectedProjectContext] = React.useState<{ userId: string; userEmail: string; isApproval: boolean; } | null>(null);

    const [selectedPasswordRequest, setSelectedPasswordRequest] = React.useState<PasswordResetRequest | null>(null);
    const [adminReply, setAdminReply] = React.useState('');
    const [isSendingReset, setIsSendingReset] = React.useState(false);
    const [resetEmailStatus, setResetEmailStatus] = React.useState<string | null>(null);

    const [managingUser, setManagingUser] = React.useState<AdminUser | null>(null);
    const [managingUserProfile, setManagingUserProfile] = React.useState<UserProfileData | null>(null);


    const fetchData = React.useCallback(async (isRefresh = false) => {
        if (!isRefresh) setIsLoading(true);
        setError(null);
        try {
            const [statsData, pendingData, reportsData, passwordReqsData, feedbackData, announcementsData, aiConfigData] = await Promise.all([
                getAdminDashboardStats(),
                getPendingSubmissions(),
                getReportedReviews(),
                adminGetPasswordResetRequests(),
                adminGetFeedback(),
                adminGetAnnouncements(),
                adminGetAIConfig(),
            ]);
            setStats(statsData);
            setPending(pendingData);
            setReports(reportsData);
            setPasswordRequests(passwordReqsData);
            setFeedback(feedbackData);
            setAnnouncements(announcementsData);
            setAiConfig(aiConfigData);
            // Load recent logs lazily if needed
            try { const logs = await adminGetLogs(200); setAdminLogs(logs); } catch { }
        } catch (err) {
            console.error("Failed to fetch admin data:", err);
            setError("Could not load dashboard data.");
        } finally {
            if (!isRefresh) setIsLoading(false);
        }
    }, []);

    React.useEffect(() => {
        fetchData();
    }, [fetchData]);

    React.useEffect(() => {
        if (selectedPasswordRequest) {
            const updatedRequest = passwordRequests.find(r => r.id === selectedPasswordRequest.id);
            if (updatedRequest) {
                setSelectedPasswordRequest(updatedRequest);
            }
        }
    }, [passwordRequests, selectedPasswordRequest]);

    const handleViewSubmission = (p: PendingProject) => {
        setSelectedProject(p);
        setSelectedProjectContext({ userId: p.user.uid, userEmail: p.user.email, isApproval: true });
        setView('project_viewer');
    }

    const handleViewUserProjects = async (user: AdminUser) => {
        setIsLoading(true);
        setError(null);
        try {
            const projects = await adminLoadUserProjects(user.uid);
            setUserProjects(projects);
            setSelectedUser(user);
            setView('user_projects');
        } catch (err) {
            console.error("Failed to load user projects", err);
            setError("Could not load projects for this user.");
        } finally {
            setIsLoading(false);
            setManagingUser(null);
        }
    };

    const handleViewProject = (project: Project) => {
        if (!selectedUser) return;
        setSelectedProject(project);
        setSelectedProjectContext({ userId: selectedUser.uid, userEmail: selectedUser.email, isApproval: false });
        setView('project_viewer');
    };

    const handleDeleteReview = async (report: ReportedReview) => {
        if (!window.confirm("Are you sure you want to delete this review permanently? This cannot be undone.")) return;
        try {
            await adminDeleteReview(report.projectId, report.reviewId, report.id);
            await adminLog('delete_review', { projectId: report.projectId, reviewId: report.reviewId, reportId: report.id });
            setToast({ message: 'Review deleted.', type: 'success' });
            fetchData(true);
        } catch (e) {
            setToast({ message: 'Failed to delete review.', type: 'error' });
        }
    };

    const handleDismissReport = async (report: ReportedReview) => {
        try {
            await adminDismissReport(report.id, report.projectId, report.id);
            await adminLog('dismiss_report', { reportId: report.id, projectId: report.projectId });
            setToast({ message: 'Report dismissed.', type: 'success' });
            fetchData(true);
        } catch (e) {
            setToast({ message: 'Failed to dismiss report.', type: 'error' });
        }
    };

    const handleSendAdminReply = async () => {
        if (!adminReply.trim() || !selectedPasswordRequest) return;
        try {
            await adminSendMessageInResetRequest(selectedPasswordRequest.id, adminReply);
            await adminLog('password_request_reply', { requestId: selectedPasswordRequest.id });
            setAdminReply('');
            setToast({ message: 'Reply sent.', type: 'success' });
            fetchData(true);
        } catch (e) {
            setToast({ message: 'Failed to send reply.', type: 'error' });
        }
    };

    const handleUpdateRequestStatus = async (status: 'open' | 'closed') => {
        if (!selectedPasswordRequest) return;
        try {
            await adminUpdateResetRequestStatus(selectedPasswordRequest.id, status);
            await adminLog('password_request_status', { requestId: selectedPasswordRequest.id, status });
            setToast({ message: 'Request status updated.', type: 'success' });
            fetchData(true);
        } catch (e) {
            setToast({ message: 'Failed to update status.', type: 'error' });
        }
    };

    const handleSendResetEmail = async () => {
        if (!selectedPasswordRequest?.userEmail) return;
        setResetEmailStatus(null);
        setIsSendingReset(true);
        const res = await requestPasswordResetEmail(selectedPasswordRequest.userEmail);
        setIsSendingReset(false);
        setResetEmailStatus(res.message || (res.success ? 'Password reset email sent.' : 'Failed to send reset email.'));
    };

    const openManageModal = async (user: AdminUser) => {
        setManagingUser(user);
        const profile = await getUserProfile(user.uid);
        setManagingUserProfile(profile);
    };

    const handleCloseManageModal = () => {
        setManagingUser(null);
        setManagingUserProfile(null);
    };

    const handleSaveUser = async (userId: string, updates: Partial<UserProfileData>) => {
        try {
            await adminUpdateUserProfile(userId, updates);
            await adminLog('update_user_profile', { userId, updates });
            handleCloseManageModal();
            setToast({ message: 'User updated.', type: 'success' });
            fetchData(true);
        } catch (e) {
            setToast({ message: 'Failed to update user.', type: 'error' });
        }
    };

    const handleFeedbackStatusChange = async (feedbackId: string, status: Feedback['status']) => {
        try {
            await adminUpdateFeedbackStatus(feedbackId, status);
            setFeedback(prev => prev.map(f => f.id === feedbackId ? { ...f, status } : f));
        } catch (e) {
            console.error("Failed to update feedback status", e);
            setError("Could not update feedback status.");
        }
    };

    const AdminLogsView = () => (
        <div>
            <h2 className="text-lg font-semibold mb-4 text-white text-glow">Admin Logs</h2>
            <div className="glass-panel-future rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-300">
                        <thead className="text-xs text-gray-400 uppercase bg-black/20">
                            <tr>
                                <th scope="col" className="px-4 py-3">Action</th>
                                <th scope="col" className="px-4 py-3">Admin</th>
                                <th scope="col" className="px-4 py-3">Timestamp</th>
                                <th scope="col" className="px-4 py-3">Payload</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {adminLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="text-center py-8 text-gray-500">No logs found.</td>
                                </tr>
                            ) : (
                                adminLogs.map((log: any) => (
                                    <tr key={log.id} className="hover:bg-white/5 transition-colors">
                                        <td className="px-4 py-3 font-medium text-white whitespace-nowrap">{log.action}</td>
                                        <td className="px-4 py-3">{log.adminEmail || log.adminId}</td>
                                        <td className="px-4 py-3">{log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString() : ''}</td>
                                        <td className="px-4 py-3 max-w-[400px]"><pre className="text-xs bg-black/30 p-2 rounded overflow-auto border border-white/10">{JSON.stringify(log.payload, null, 2)}</pre></td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    // --- Render Helpers ---

    if (view === 'project_viewer' && selectedProject && selectedProjectContext) {
        return (
            <AdminProjectViewer
                project={selectedProject}
                userId={selectedProjectContext.userId}
                userEmail={selectedProjectContext.userEmail}
                isApprovalMode={selectedProjectContext.isApproval}
                onBack={() => {
                    setView(selectedProjectContext.isApproval ? 'submissions' : 'user_projects');
                    setSelectedProject(null);
                    setSelectedProjectContext(null);
                    fetchData(true); // Refresh data in case status changed
                }}
            />
        );
    }

    const formatJoinDate = (date: Date | null) => {
        if (!date) return 'N/A';
        return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };


    const MainDashboard = () => (
        <div className="space-y-8 animate-fade-in">
            {/* Top Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                <StatCard
                    title={t('admin.totalUsers')}
                    value={stats?.totalUsers ?? 0}
                    icon={<UsersIcon className="w-6 h-6" />}
                    color="blue"
                />
                <StatCard
                    title={t('admin.totalProjects')}
                    value={stats?.totalProjects ?? 0}
                    icon={<FolderIcon className="w-6 h-6" />}
                    color="green"
                />
                <StatCard
                    title={t('admin.newFeedback')}
                    value={feedback?.filter(f => f.status === 'new').length ?? 0}
                    icon={<LightBulbIcon className="w-6 h-6" />}
                    color="yellow"
                />
                <StatCard
                    title={t('admin.reportedReviews')}
                    value={reports?.length ?? 0}
                    icon={<FlagIcon className="w-6 h-6" />}
                    color="red"
                />
                <StatCard
                    title={t('admin.passwordRequests')}
                    value={passwordRequests?.filter(r => r.status === 'open').length ?? 0}
                    icon={<KeyIcon className="w-6 h-6" />}
                    color="orange"
                />
            </div>

            {/* Middle Section: Live System Status */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 1. Holographic Chart */}
                <div className="lg:col-span-2 glass-panel-future p-6 flex flex-col min-h-[300px] relative overflow-hidden group">
                    {/* Background Grid */}
                    <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none"></div>

                    <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2 relative z-10">
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                        {t('admin.systemActivity')}
                    </h3>

                    <div className="flex-1 relative flex items-end gap-1 overflow-hidden opacity-80 z-10">
                        {/* Mock Bars */}
                        {Array.from({ length: 40 }).map((_, i) => {
                            const height = Math.max(10, Math.random() * 100);
                            return (
                                <div
                                    key={i}
                                    className="flex-1 bg-gradient-to-t from-blue-600/20 to-blue-400/60 transition-all duration-300 rounded-t-sm"
                                    style={{ height: `${height}%`, animation: `pulse-slow ${2 + Math.random()}s infinite` }}
                                ></div>
                            )
                        })}
                    </div>
                </div>

                {/* 2. System Logs (Mock Terminal) */}
                <div className="glass-panel-future p-6 font-mono text-sm flex flex-col relative overflow-hidden">
                    <h3 className="text-gray-400 uppercase tracking-widest text-xs mb-4 border-b border-white/10 pb-2">Nexus Core Logs</h3>
                    <div className="flex-1 overflow-hidden relative min-h-[200px]">
                        <div className="absolute inset-0 flex flex-col justify-end space-y-2">
                            {[
                                "> System status: NOMINAL",
                                "> Detecting new user signals...",
                                "> Optimizing database queries...",
                                "> Gemini 2.5 Flash: CONNECTED",
                                "> Security protocols: ACTIVE"
                            ].map((log, i) => (
                                <div key={i} className="text-green-400/80 animate-fade-in truncate">
                                    {log}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Users Table */}
            <div>
                <h2 className="text-lg font-semibold mb-4 text-white text-glow">{t('admin.users')}</h2>
                <div className="glass-panel-future rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-300">
                            <thead className="text-xs text-gray-400 uppercase bg-black/20">
                                <tr>
                                    <th scope="col" className="px-6 py-4">{t('admin.email')}</th>
                                    <th scope="col" className="px-6 py-4">{t('admin.status')}</th>
                                    <th scope="col" className="px-6 py-4 text-center">{t('admin.projects')}</th>
                                    <th scope="col" className="px-6 py-4">{t('admin.joinedDate')}</th>
                                    <th scope="col" className="px-6 py-4"><span className="sr-only">{t('admin.actions')}</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {stats && stats.users.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="text-center py-8 text-gray-500">{t('admin.noUsers')}</td>
                                    </tr>
                                ) : (
                                    stats?.users.map(user => (
                                        <tr key={user.uid} className="hover:bg-white/5 transition-colors group">
                                            <td className="px-6 py-4 font-medium text-white group-hover:text-glow transition-all">{user.email}</td>
                                            <td className="px-6 py-4"><UserStatusBadge status={user.status} isVerified={user.isVerified} /></td>
                                            <td className="px-6 py-4 text-center">{user.projectCount}</td>
                                            <td className="px-6 py-4">{formatJoinDate(user.createdAt)}</td>
                                            <td className="px-6 py-4 text-right">
                                                <button onClick={() => openManageModal(user)} className="px-3 py-1 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all">
                                                    {t('admin.manage')}
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );

    const UserProjectsView = () => (
        <div>
            <button onClick={() => setView('dashboard')} className="flex items-center gap-2 mb-4 text-sm text-gray-400 hover:text-white transition-colors">
                <ArrowLeftIcon className="w-4 h-4" />
                {t('admin.backToDashboard')}
            </button>
            <h2 className="text-xl font-semibold mb-4 text-white text-glow">{t('admin.projectsFor', { email: selectedUser?.email })}</h2>
            <div className="glass-panel-future rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-300">
                        <thead className="text-xs text-gray-400 uppercase bg-black/20">
                            <tr>
                                <th scope="col" className="px-6 py-3">{t('admin.projectName')}</th>
                                <th scope="col" className="px-6 py-3 text-center">{t('admin.files')}</th>
                                <th scope="col" className="px-6 py-3">{t('admin.marketplaceStatus')}</th>
                                <th scope="col" className="px-6 py-3"><span className="sr-only">{t('admin.actions')}</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {userProjects.length === 0 ? (
                                <tr><td colSpan={4} className="text-center py-8 text-gray-500">{t('admin.noProjects')}</td></tr>
                            ) : (
                                userProjects.map(p => (
                                    <tr key={p.id} className="hover:bg-white/5 transition-colors">
                                        <td className="px-6 py-4 font-medium text-white whitespace-nowrap">{p.name}</td>
                                        <td className="px-6 py-4 text-center">{p.files.length}</td>
                                        <td className="px-6 py-4 capitalize">{p.shareData?.status || 'None'}</td>
                                        <td className="px-6 py-4 text-right">
                                            <button onClick={() => handleViewProject(p)} className="px-3 py-1 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all">
                                                {t('admin.open')}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    const SubmissionsView = () => (
        <div>
            <h2 className="text-lg font-semibold mb-4 text-white text-glow">{t('admin.pendingSubmissions')}</h2>
            <div className="glass-panel-future rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-300">
                        <thead className="text-xs text-gray-400 uppercase bg-black/20">
                            <tr>
                                <th scope="col" className="px-6 py-3">{t('admin.projectName')}</th>
                                <th scope="col" className="px-6 py-3">{t('admin.submittedBy')}</th>
                                <th scope="col" className="px-6 py-3">{t('admin.category')}</th>
                                <th scope="col" className="px-6 py-3"><span className="sr-only">{t('admin.actions')}</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {pending.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="text-center py-8 text-gray-500">{t('admin.noPending')}</td>
                                </tr>
                            ) : (
                                pending.map(p => (
                                    <tr key={p.id} className="hover:bg-white/5 transition-colors">
                                        <td className="px-6 py-4 font-medium text-white whitespace-nowrap">{p.name}</td>
                                        <td className="px-6 py-4">{p.user.email}</td>
                                        <td className="px-6 py-4">{p.shareData?.category}</td>
                                        <td className="px-6 py-4 text-right">
                                            <button onClick={() => handleViewSubmission(p)} className="px-3 py-1 rounded-lg bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 transition-all">
                                                {t('admin.review')}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    const ReportsView = () => (
        <div>
            <h2 className="text-lg font-semibold mb-4 text-white text-glow">Reported Reviews</h2>
            <div className="glass-panel-future rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-300">
                        <thead className="text-xs text-gray-400 uppercase bg-black/20">
                            <tr>
                                <th scope="col" className="px-6 py-3 w-1/3">{t('admin.reviewContent')}</th>
                                <th scope="col" className="px-6 py-3">{t('admin.project')}</th>
                                <th scope="col" className="px-6 py-3">{t('admin.reportedBy')}</th>
                                <th scope="col" className="px-6 py-3 text-right">{t('admin.actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {reports.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="text-center py-8 text-gray-500">{t('admin.noReports')}</td>
                                </tr>
                            ) : (
                                reports.map(r => (
                                    <tr key={r.id} className="hover:bg-white/5 transition-colors">
                                        <td className="px-6 py-4 italic text-gray-400">"{r.reviewContent}"</td>
                                        <td className="px-6 py-4 font-medium text-white">{r.projectName}</td>
                                        <td className="px-6 py-4">{r.reporterEmail}</td>
                                        <td className="px-6 py-4 text-right space-x-2">
                                            <button onClick={() => handleDismissReport(r)} className="text-green-400 hover:text-green-300 hover:underline">
                                                {t('admin.dismiss')}
                                            </button>
                                            <button onClick={() => handleDeleteReview(r)} className="text-red-400 hover:text-red-300 hover:underline">
                                                {t('admin.delete')}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );

    const PasswordRequestsView = () => (
        <div className="flex gap-6 h-[calc(100vh-150px)]">
            <div className="w-1/3 glass-panel-future rounded-xl flex flex-col">
                <h2 className="text-lg font-semibold p-4 border-b border-white/10 text-white">{t('admin.openRequests')}</h2>
                <div className="flex-1 overflow-y-auto">
                    {passwordRequests.filter(r => r.status === 'open').length === 0 ? (
                        <p className="p-4 text-sm text-gray-500">{t('admin.noRequests')}</p>
                    ) : (
                        passwordRequests.filter(r => r.status === 'open').map(req => (
                            <button key={req.id} onClick={() => setSelectedPasswordRequest(req)} className={`w-full text-left p-4 border-b border-white/5 hover:bg-white/5 transition-colors ${selectedPasswordRequest?.id === req.id ? 'bg-blue-900/40 border-l-4 border-l-blue-500' : ''}`}>
                                <p className="font-semibold text-white">{req.userEmail}</p>
                                <p className="text-xs text-gray-400">{(req.createdAt as any)?.toDate().toLocaleString()}</p>
                            </button>
                        ))
                    )}
                </div>
            </div>
            <div className="w-2/3 glass-panel-future rounded-xl flex flex-col">
                {selectedPasswordRequest ? (
                    <>
                        <div className="p-4 border-b border-white/10 flex justify-between items-center">
                            <h3 className="font-semibold text-lg text-white">{selectedPasswordRequest.userEmail}</h3>
                            <div className="flex items-center gap-2">
                                <button onClick={handleSendResetEmail} disabled={isSendingReset} className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50">
                                    {isSendingReset ? t('admin.sending') : t('admin.sendResetEmail')}
                                </button>
                                <button onClick={() => handleUpdateRequestStatus('closed')} className="px-3 py-1 text-sm bg-green-600 text-white rounded-md hover:bg-green-700">{t('admin.markResolved')}</button>
                            </div>
                        </div>
                        {resetEmailStatus && (
                            <div className="px-4 pt-2 text-xs text-blue-400">{resetEmailStatus}</div>
                        )}
                        <div className="flex-1 p-4 overflow-y-auto space-y-4">
                            {selectedPasswordRequest.messages?.map(msg => (
                                <div key={msg.id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-md p-3 rounded-xl ${msg.sender === 'admin' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'bg-gray-800 text-gray-200 border border-white/10'}`}>
                                        <p className="text-sm">{msg.content}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="p-4 border-t border-white/10">
                            <div className="flex gap-2">
                                <input type="text" value={adminReply} onChange={e => setAdminReply(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSendAdminReply()} placeholder={t('admin.typeReply')} className="flex-1 input-modern bg-black/30 border-white/10 text-white" />
                                <button onClick={handleSendAdminReply} className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700">{t('admin.send')}</button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex items-center justify-center h-full text-gray-500">
                        <p>Select a request to view the conversation.</p>
                    </div>
                )}
            </div>
        </div>
    );

    const FeedbackView = () => {
        const [statusFilter, setStatusFilter] = React.useState('all');
        const [typeFilter, setTypeFilter] = React.useState('all');

        const filteredFeedback = feedback.filter(item => {
            const statusMatch = statusFilter === 'all' || item.status === statusFilter;
            const typeMatch = typeFilter === 'all' || item.type === typeFilter;
            return statusMatch && typeMatch;
        });

        return (
            <div>
                <h2 className="text-lg font-semibold mb-4 text-white text-glow">{t('admin.userFeedback')}</h2>
                <div className="flex gap-4 mb-4">
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="bg-black/30 border border-white/10 rounded-md p-2 text-white">
                        <option value="all">{t('admin.allStatuses')}</option>
                        <option value="new">New</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                    </select>
                    <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="bg-black/30 border border-white/10 rounded-md p-2 text-white">
                        <option value="all">{t('admin.allTypes')}</option>
                        <option value="General Feedback">General Feedback</option>
                        <option value="Feature Request">Feature Request</option>
                        <option value="Bug Report">Bug Report</option>
                    </select>
                </div>
                <div className="glass-panel-future rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-300">
                            <thead className="text-xs text-gray-400 uppercase bg-black/20">
                                <tr>
                                    <th scope="col" className="px-6 py-3 w-1/2">{t('admin.message')}</th>
                                    <th scope="col" className="px-6 py-3">{t('admin.user')}</th>
                                    <th scope="col" className="px-6 py-3">{t('admin.type')}</th>
                                    <th scope="col" className="px-6 py-3">{t('admin.status')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredFeedback.length === 0 ? (
                                    <tr><td colSpan={4} className="text-center py-8 text-gray-500">{t('admin.noFeedback')}</td></tr>
                                ) : (
                                    filteredFeedback.map(item => (
                                        <tr key={item.id} className="hover:bg-white/5 transition-colors">
                                            <td className="px-6 py-4 text-gray-300 whitespace-pre-wrap">{item.message}</td>
                                            <td className="px-6 py-4">{item.userEmail}</td>
                                            <td className="px-6 py-4">{item.type}</td>
                                            <td className="px-6 py-4">
                                                <select
                                                    value={item.status}
                                                    onChange={(e) => handleFeedbackStatusChange(item.id, e.target.value as Feedback['status'])}
                                                    className="bg-black/30 border border-white/10 text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-1.5"
                                                >
                                                    <option value="new">New</option>
                                                    <option value="in_progress">In Progress</option>
                                                    <option value="resolved">Resolved</option>
                                                </select>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        )
    };

    const AnnouncementsView = () => {
        const [newMessage, setNewMessage] = React.useState('');
        const [isSubmitting, setIsSubmitting] = React.useState(false);

        const handleCreate = async () => {
            if (!newMessage.trim()) return;
            setIsSubmitting(true);
            await adminCreateAnnouncement(newMessage);
            await adminLog('create_announcement', { message: newMessage });
            setNewMessage('');
            setIsSubmitting(false);
            fetchData(true);
        };

        const handleToggle = async (id: string, current: boolean) => {
            await adminUpdateAnnouncement(id, { isActive: !current });
            await adminLog('toggle_announcement', { id, isActive: !current });
            fetchData(true);
        };

        const handleDelete = async (id: string) => {
            if (window.confirm("Delete this announcement?")) {
                await adminDeleteAnnouncement(id);
                await adminLog('delete_announcement', { id });
                fetchData(true);
            }
        };

        return (
            <div>
                <h2 className="text-lg font-semibold mb-4 text-white text-glow">{t('admin.announcements')}</h2>
                <div className="glass-panel-future p-6 rounded-xl mb-6">
                    <h3 className="font-semibold mb-2 text-white">{t('admin.createNew')}</h3>
                    <div className="flex gap-2">
                        <input type="text" value={newMessage} onChange={e => setNewMessage(e.target.value)} placeholder={t('admin.enterMessage')} className="flex-1 bg-black/30 text-white p-3 rounded-xl border border-white/10 focus:ring-blue-500 focus:outline-none placeholder-gray-500" />
                        <button onClick={handleCreate} disabled={isSubmitting} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 flex items-center shadow-lg shadow-blue-600/20">{isSubmitting && <LoadingSpinner className="w-4 h-4 mr-2" />} {t('admin.create')}</button>
                    </div>
                </div>
                <div className="glass-panel-future rounded-xl overflow-hidden">
                    <table className="w-full text-sm text-gray-300">
                        <thead className="text-xs text-gray-400 uppercase bg-black/20">
                            <tr>
                                <th className="px-6 py-3 text-left">Message</th>
                                <th className="px-6 py-3 text-center">Status</th>
                                <th className="px-6 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {announcements.map(a => (
                                <tr key={a.id} className="hover:bg-white/5 transition-colors">
                                    <td className="px-6 py-4">{a.message}</td>
                                    <td className="px-6 py-4 text-center">
                                        <button onClick={() => handleToggle(a.id, a.isActive)} className={`px-3 py-1 text-xs rounded-full transition-all ${a.isActive ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'}`}>
                                            {a.isActive ? t('admin.active') : t('admin.inactive')}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button onClick={() => handleDelete(a.id)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-full transition-all"><TrashIcon className="w-5 h-5" /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    };

    const AISettingsView = () => {
        const [prompt, setPrompt] = React.useState(aiConfig?.systemPrompt || '');
        const [apiKey, setApiKey] = React.useState(aiConfig?.apiKey || '');
        const [model, setModel] = React.useState(aiConfig?.model || 'gemini-pro');
        const [isSaving, setIsSaving] = React.useState(false);

        const handleSave = async () => {
            setIsSaving(true);
            await adminUpdateAIConfig({ systemPrompt: prompt, apiKey, model });
            fetchData(true);
            setIsSaving(false);
        };

        return (
            <div>
                <h2 className="text-lg font-semibold mb-4 text-white text-glow">{t('admin.aiSettings')}</h2>
                <div className="glass-panel-future p-8 rounded-xl">
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            API Key
                        </label>
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            className="w-full p-3 border border-white/10 rounded-xl bg-black/30 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all placeholder-gray-600"
                            placeholder="Enter Gemini API Key"
                        />
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            Model (e.g., gemini-pro, gemini-1.5-pro)
                        </label>
                        <input
                            type="text"
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            className="w-full p-3 border border-white/10 rounded-xl bg-black/30 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all placeholder-gray-600"
                            placeholder="Enter Model ID manually"
                        />
                    </div>

                    <h3 className="font-semibold mb-2 text-white">{t('admin.systemPrompt')}</h3>
                    <p className="text-sm text-gray-400 mb-4">{t('admin.promptHelp')}</p>
                    <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={15} className="w-full font-mono text-xs bg-[#050b14] p-4 rounded-xl border border-white/10 focus:ring-blue-500 focus:border-blue-500/50 focus:outline-none text-green-400 shadow-inner" />
                    <div className="flex justify-end mt-6">
                        <button onClick={handleSave} disabled={isSaving} className="px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 flex items-center shadow-lg shadow-blue-600/20 active:scale-95 transition-all">{isSaving && <LoadingSpinner className="w-4 h-4 mr-2" />} {t('admin.savePrompt')}</button>
                    </div>
                </div>
            </div>
        );
    };

    const renderContent = () => {
        if (isLoading && !stats) {
            return (
                <div className="flex items-center justify-center h-full">
                    <LoadingSpinner className="w-12 h-12 text-blue-500" />
                </div>
            );
        }

        if (error) {
            return (
                <div className="flex flex-col items-center justify-center h-full text-red-500">
                    <ExclamationTriangleIcon className="w-12 h-12 mb-4" />
                    <p className="text-lg font-medium">{error}</p>
                    <button onClick={() => fetchData(true)} className="mt-4 px-4 py-2 bg-red-100 dark:bg-red-900/30 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors">
                        Retry
                    </button>
                </div>
            );
        }

        switch (view) {
            case 'dashboard': return <MainDashboard />;
            case 'analytics': return <AnalyticsDashboard />;
            case 'marketplace_mgmt': return <MarketplaceManagement />;
            case 'submissions': return <SubmissionsView />;
            case 'feedback': return <FeedbackView />;
            case 'reports': return <ReportsView />;
            case 'password_requests': return <PasswordRequestsView />;
            case 'announcements': return <AnnouncementsView />;
            case 'ai_settings': return <AISettingsView />;
            case 'admin_logs': return <AdminLogsView />;
            case 'user_projects': return <UserProjectsView />;
            default: return <MainDashboard />;
        }
    };

    return (
        <div className="flex h-screen bg-[#050b14] text-gray-100 font-sans overflow-hidden relative transition-colors duration-300">
            {/* Animated Background */}
            <div className="absolute inset-0 bg-grid-pattern opacity-20 pointer-events-none"></div>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0f172a]/50 to-[#050b14] pointer-events-none"></div>

            {/* Sidebar */}
            <div className="relative z-10">
                <AdminSidebar
                    currentView={view}
                    onChangeView={setView}
                    onLogout={onLogout}
                    counts={{
                        submissions: pending.length,
                        feedback: feedback.filter(f => f.status === 'new').length,
                        reports: reports.length,
                        requests: passwordRequests.filter(r => r.status === 'open').length
                    }}
                />
            </div>

            <main className="flex-1 overflow-y-auto relative z-10 scrollbar-cyber p-4 lg:p-8">
                {/* Top Bar - Transparent & Floating */}
                <header className="mb-8 flex justify-between items-end animate-slide-up">
                    <div>
                        <div className="text-xs text-indigo-400 font-mono mb-1 tracking-widest uppercase">System Overview</div>
                        <h1 className="text-4xl font-bold text-white tracking-tight border-b-0">
                            {t(`admin.tabs.${view === 'password_requests' ? 'resetRequests' : view}`) || view.replace('_', ' ')}
                        </h1>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => fetchData(true)}
                            className="p-2 text-gray-500 hover:text-blue-500 transition-colors rounded-full hover:bg-blue-50 dark:hover:bg-blue-900/20"
                            title="Refresh Data"
                        >
                            <RefreshIcon className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                        </button>
                        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-blue-500/30">
                            A
                        </div>
                    </div>
                </header>

                <div className="p-8">
                    {renderContent()}
                </div>
            </main>

            {/* Modals */}
            {managingUser && managingUserProfile && (
                <ManageUserModal
                    user={managingUser}
                    profile={managingUserProfile}
                    onClose={handleCloseManageModal}
                    onSave={handleSaveUser}
                    onViewProjects={() => handleViewUserProjects(managingUser)}
                />
            )}
        </div>
    );
};

export default AdminPanel;