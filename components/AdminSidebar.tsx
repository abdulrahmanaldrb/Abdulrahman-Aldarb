import * as React from 'react';
import { useApp } from '../context/AppContext';
import { AdminView } from '../types';
import {
    HomeIcon, UsersIcon, FolderIcon, ChartBarIcon,
    StoreIcon, InboxIcon, ChatBubbleLeftRightIcon,
    FlagIcon, KeyIcon, MegaphoneIcon, CpuChipIcon,
    ClipboardDocumentListIcon, LogOutIcon, ChevronLeftIcon, ChevronRightIcon
} from './icons';

interface AdminSidebarProps {
    currentView: AdminView;
    onChangeView: (view: AdminView) => void;
    onLogout: () => void;
    counts?: {
        submissions?: number;
        feedback?: number;
        reports?: number;
        requests?: number;
    };
}

const AdminSidebar: React.FC<AdminSidebarProps> = ({ currentView, onChangeView, onLogout, counts }) => {
    const { t } = useApp();
    const [isCollapsed, setIsCollapsed] = React.useState(false);

    const menuItems = [
        { id: 'dashboard', label: t('admin.tabs.dashboard'), icon: <HomeIcon className="w-5 h-5" /> },
        { id: 'analytics', label: t('admin.tabs.analytics'), icon: <ChartBarIcon className="w-5 h-5" /> },
        { id: 'marketplace_mgmt', label: t('admin.tabs.marketplace'), icon: <StoreIcon className="w-5 h-5" /> },
        { id: 'submissions', label: t('admin.tabs.submissions'), icon: <InboxIcon className="w-5 h-5" />, count: counts?.submissions },
        { id: 'feedback', label: t('admin.tabs.feedback'), icon: <ChatBubbleLeftRightIcon className="w-5 h-5" />, count: counts?.feedback },
        { id: 'reports', label: t('admin.tabs.reports'), icon: <FlagIcon className="w-5 h-5" />, count: counts?.reports },
        { id: 'password_requests', label: t('admin.tabs.resetRequests'), icon: <KeyIcon className="w-5 h-5" />, count: counts?.requests },
        { id: 'announcements', label: t('admin.tabs.announcements'), icon: <MegaphoneIcon className="w-5 h-5" /> },
        { id: 'ai_settings', label: t('admin.tabs.aiSettings'), icon: <CpuChipIcon className="w-5 h-5" /> },
        { id: 'admin_logs', label: t('admin.tabs.adminLogs'), icon: <ClipboardDocumentListIcon className="w-5 h-5" /> },
    ];

    return (
        <aside
            className={`
                relative h-screen glass-panel-future border-r border-white/5 
                transition-all duration-300 ease-in-out flex flex-col sticky top-0 m-4 rounded-3xl
                ${isCollapsed ? 'w-20' : 'w-64'}
                shadow-[0_0_50px_rgba(0,0,0,0.5)]
            `}
        >
            {/* Toggle Button */}
            <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="absolute -right-3 top-8 bg-indigo-600 text-white p-1 rounded-full shadow-[0_0_10px_#6366f1] hover:bg-indigo-500 transition-all z-50 hover:scale-110"
            >
                {isCollapsed ? <ChevronRightIcon className="w-4 h-4" /> : <ChevronLeftIcon className="w-4 h-4" />}
            </button>

            {/* Logo Area */}
            <div className="p-6 flex items-center justify-center border-b border-white/5 relative overflow-hidden">
                <div className={`
                    font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-indigo-400
                    transition-all duration-300 tracking-wider
                    ${isCollapsed ? 'text-xl' : 'text-2xl text-holo text-glow'}
                `}>
                    {isCollapsed ? 'NX' : 'NEXUS'}
                </div>
                {!isCollapsed && <div className="absolute inset-0 bg-blue-500/5 bg-grid-pattern opacity-30 pointer-events-none"></div>}
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-2 scrollbar-cyber">
                {menuItems.map((item) => {
                    const isActive = currentView === item.id;
                    return (
                        <button
                            key={item.id}
                            onClick={() => onChangeView(item.id as AdminView)}
                            className={`
                                w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-300 group relative overflow-hidden
                                ${isActive
                                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                                }
                                ${isCollapsed ? 'justify-center' : ''}
                            `}
                            title={isCollapsed ? item.label : ''}
                        >
                            {/* Active Glow Backdrop */}
                            {isActive && <div className="absolute inset-0 bg-indigo-500/10 blur-xl"></div>}

                            <span className={`relative z-10 ${isActive ? 'text-indigo-400 text-glow' : 'text-gray-500 group-hover:text-gray-300'}`}>
                                {item.icon}
                            </span>

                            {!isCollapsed && (
                                <span className={`flex-1 text-left text-sm font-medium truncate relative z-10 ${isActive ? 'text-glow' : ''}`}>
                                    {item.label}
                                </span>
                            )}

                            {!isCollapsed && item.count !== undefined && item.count > 0 && (
                                <span className="px-2 py-0.5 text-xs font-bold bg-red-500/20 text-red-400 rounded-full border border-red-500/20 relative z-10 animate-pulse">
                                    {item.count}
                                </span>
                            )}

                            {isCollapsed && item.count !== undefined && item.count > 0 && (
                                <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full ring-2 ring-gray-900 animate-ping" />
                            )}

                            {/* Hover slide effect */}
                            <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/5 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                        </button>
                    );
                })}
            </nav>

            {/* Footer / Logout */}
            <div className="p-4 border-t border-white/5">
                <button
                    onClick={onLogout}
                    className={`
                        w-full flex items-center gap-3 px-3 py-3 rounded-xl 
                        text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-300 group
                        ${isCollapsed ? 'justify-center' : ''}
                    `}
                    title={t('admin.logout')}
                >
                    <LogOutIcon className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
                    {!isCollapsed && <span className="text-sm font-medium">{t('admin.logout')}</span>}
                </button>
            </div>
        </aside>
    );
};

export default AdminSidebar;
