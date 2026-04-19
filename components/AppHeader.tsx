import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ProjectInvitation, Notification, ProjectFile } from '../types';
import {
    ArrowLeftIcon, ArrowRightIcon, RefreshIcon, ArrowDownTrayIcon,
    DevicePhoneMobileIcon, ArrowsPointingOutIcon, ArrowsPointingInIcon,
    InformationCircleIcon, StopIcon, BellIcon, UsersIcon,
    ChatBubbleLeftEllipsisIcon, GlobeAltIcon, CommandLineIcon, MagicWandIcon, StoreIcon
} from './icons';
import NotificationsPanel from './NotificationsPanel';

// Local Icons
const ClockIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const QrCodeIcon = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 013.75 9.375v-4.5zM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 01-1.125-1.125v-4.5zM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0113.5 9.375v-4.5z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 6.75h.75v.75h-.75v-.75zM6.75 16.5h.75v.75h-.75v-.75zM16.5 6.75h.75v.75h-.75v-.75zM13.5 13.5h.75v.75h-.75v-.75zM13.5 19.5h.75v.75h-.75v-.75zM19.5 13.5h.75v.75h-.75v-.75zM16.5 16.5h.75v.75h-.75v-.75zM19.5 19.5h.75v.75h-.75v-.75z" />
    </svg>
);

interface AppHeaderProps {
    onShowIntro: () => void;
    onDownload: () => void;
    toggleMobilePreview: () => void;
    isMobilePreview: boolean;
    toggleFullScreen: () => void;
    isFullScreen: boolean;
    invitations: ProjectInvitation[];
    notifications: Notification[];
    onRespondToInvitation: (id: string, accept: boolean) => void;
    onPublishHosting: () => void;
    onPublishMarketplace: () => void;
    onCollaborate: () => void;
    onToggleProjectChat: () => void;
    onMarkNotificationAsRead: (id: string) => void;
    onMarkAllNotificationsAsRead: () => void;
    isActionDisabled: boolean;
    onViewMarketplace: () => void;
    activeTab: 'code' | 'preview';
    setActiveTab: (tab: 'code' | 'preview') => void;
    onUndo: () => void;
    onRedo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    onRefresh: () => void;
    previewPath: string | null;
    onSetPreviewPath: (path: string) => void;
    projectFiles: ProjectFile[];
    onToggleConsole: () => void;
    isConsoleOpen: boolean;
    onShowHistory: () => void;
    onShowMobileQR: () => void;
    onToggleVisualTweaker: () => void;
    isVisualTweakerActive: boolean;
}

const AppHeader: React.FC<AppHeaderProps> = ({
    onShowIntro, onDownload,
    toggleMobilePreview, isMobilePreview,
    toggleFullScreen, isFullScreen,
    invitations, notifications, onRespondToInvitation,
    onPublishHosting, onPublishMarketplace, onCollaborate, onToggleProjectChat,
    onMarkNotificationAsRead, onMarkAllNotificationsAsRead,
    isActionDisabled, onViewMarketplace,
    activeTab, setActiveTab, onUndo, onRedo, canUndo, canRedo, onRefresh, previewPath, onSetPreviewPath, projectFiles,
    onToggleConsole, isConsoleOpen,
    onShowHistory, onShowMobileQR,
    onToggleVisualTweaker, isVisualTweakerActive
}) => {
    const { t } = useApp();
    const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
    const [localPath, setLocalPath] = useState(previewPath || '');
    const unreadCount = notifications.filter(n => !n.isRead).length;
    const invitationCount = invitations.length;
    const totalNotifications = unreadCount + invitationCount;

    useEffect(() => {
        setLocalPath(previewPath || '');
    }, [previewPath]);

    const handlePathKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            if (projectFiles.some(f => f.name === localPath)) {
                onSetPreviewPath(localPath);
            } else {
                alert(t('header.fileNotFoundToast'));
            }
            e.currentTarget.blur();
        }
    };

    return (
        <header className="flex-shrink-0 glass z-50 flex items-center justify-between px-6 h-[60px] gap-6 transition-all duration-300">
            {/* Left Section: Tabs */}
            <div className="flex items-center bg-gray-100/50 dark:bg-gray-800/50 rounded-lg p-1 backdrop-blur-sm">
                <button
                    onClick={() => setActiveTab('code')}
                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all duration-200 ${activeTab === 'code' && !isFullScreen ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                    {t('header.codeTab')}
                </button>
                <button
                    onClick={() => setActiveTab('preview')}
                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all duration-200 ${activeTab === 'preview' || isFullScreen ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                >
                    {t('header.previewTab')}
                </button>
            </div>

            {/* Center Section: Preview Controls */}
            <div className={`flex items-center gap-3 flex-grow justify-center transition-all duration-300 ${activeTab === 'preview' || isFullScreen ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'}`}>
                <div className="flex items-center gap-1 bg-white/50 dark:bg-gray-800/50 rounded-lg p-1 border border-gray-200/50 dark:border-gray-700/50 shadow-sm">
                    <button onClick={onUndo} className="p-2 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all" disabled={!canUndo} title={t('header.undo')}><ArrowLeftIcon className="w-4 h-4" /></button>
                    <button onClick={onRedo} className="p-2 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all" disabled={!canRedo} title={t('header.redo')}><ArrowRightIcon className="w-4 h-4" /></button>
                    <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-1"></div>

                    <button onClick={onShowHistory} className="p-2 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-all hover:text-blue-500" title="Time Machine (History)">
                        <ClockIcon className="w-4 h-4" />
                    </button>

                    <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-1"></div>
                    <button onClick={onRefresh} className="p-2 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-all hover:text-blue-500" title={t('header.refresh')}><RefreshIcon className="w-4 h-4" /></button>
                    <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-1"></div>
                    <button
                        onClick={onToggleConsole}
                        className={`p-2 rounded-md transition-all ${isConsoleOpen ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'hover:bg-white dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300'}`}
                        title="Toggle Console"
                    >
                        <CommandLineIcon className="w-4 h-4" />
                    </button>
                </div>

                <div className="relative group">
                    <input
                        type="text"
                        value={localPath}
                        onChange={(e) => setLocalPath(e.target.value)}
                        onKeyDown={handlePathKeyDown}
                        onBlur={() => setLocalPath(previewPath || '')}
                        className="w-64 bg-gray-100/50 dark:bg-gray-800/50 hover:bg-white dark:hover:bg-gray-800 border border-transparent hover:border-gray-300 dark:hover:border-gray-600 rounded-lg px-4 py-1.5 text-sm text-center text-gray-700 dark:text-gray-300 transition-all focus:ring-2 focus:ring-blue-500/50 focus:outline-none focus:bg-white dark:focus:bg-gray-900 shadow-inner"
                        placeholder="index.html"
                    />
                </div>
            </div>

            {/* Right Section: Actions */}
            <div className="flex items-center gap-3">
                <button
                    onClick={onViewMarketplace}
                    className="hidden md:flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 hover:scale-105 transition-all duration-200"
                    title={t('header.marketplace')}
                >
                    <StoreIcon className="w-5 h-5" />
                    <span>{t('header.marketplace')}</span>
                </button>

                <div className="h-8 w-px bg-gray-200 dark:bg-gray-700 mx-1"></div>

                <div className="flex items-center gap-1">
                    <button onClick={onPublishHosting} disabled={isActionDisabled} className="p-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 transition-colors" title={t('header.publishHosting')}>
                        <GlobeAltIcon className="w-5 h-5 stroke-2" />
                    </button>
                    <button onClick={onPublishMarketplace} disabled={isActionDisabled} className="p-2 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/20 text-gray-500 hover:text-purple-600 dark:text-gray-400 dark:hover:text-purple-400 transition-colors" title={t('header.publishMarketplace')}>
                        <StoreIcon className="w-5 h-5 stroke-2" />
                    </button>
                    <button onClick={onCollaborate} disabled={isActionDisabled} className="p-2 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 text-gray-500 hover:text-green-600 dark:text-gray-400 dark:hover:text-green-400 transition-colors" title={t('header.collaborate')}>
                        <UsersIcon className="w-5 h-5 stroke-2" />
                    </button>
                </div>

                <div className="h-8 w-px bg-gray-200 dark:bg-gray-700 mx-1"></div>

                <div className="flex items-center gap-1">
                    <button onClick={onDownload} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition-colors" title={t('header.download')}>
                        <ArrowDownTrayIcon className="w-5 h-5" />
                    </button>
                    <button onClick={onShowIntro} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition-colors" title={t('header.aboutDeveloper')}>
                        <InformationCircleIcon className="w-5 h-5" />
                    </button>

                    <div className="relative">
                        <button onClick={() => setIsNotificationsOpen(p => !p)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition-colors relative" title={t('header.notifications')}>
                            <BellIcon className="w-5 h-5" />
                            {totalNotifications > 0 && (
                                <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                                </span>
                            )}
                        </button>
                        {isNotificationsOpen && (
                            <NotificationsPanel
                                invitations={invitations}
                                notifications={notifications}
                                onRespond={onRespondToInvitation}
                                onClose={() => setIsNotificationsOpen(false)}
                                onMarkAsRead={onMarkNotificationAsRead}
                                onMarkAllAsRead={onMarkAllNotificationsAsRead}
                            />
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-1 bg-gray-100/50 dark:bg-gray-800/50 rounded-lg p-1 backdrop-blur-sm">
                    <button onClick={toggleMobilePreview} className={`p-1.5 rounded-md transition-all ${isMobilePreview ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`} title={t('header.mobileView')}>
                        <DevicePhoneMobileIcon className="w-5 h-5" />
                    </button>
                    <button onClick={onShowMobileQR} className="p-1.5 rounded-md transition-all hover:bg-white dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 hover:text-purple-600" title="Connect Real Device (QR)">
                        <QrCodeIcon className="w-5 h-5" />
                    </button>
                    <button onClick={onToggleVisualTweaker} className={`p-1.5 rounded-md transition-all ${isVisualTweakerActive ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400 ring-2 ring-purple-500/50' : 'hover:bg-white dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 hover:text-purple-600'}`} title="Visual Tweaker (Magic Wand)">
                        <MagicWandIcon className="w-5 h-5" />
                    </button>
                    <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-1"></div>
                    <button onClick={toggleFullScreen} className="p-1.5 rounded-md hover:bg-white dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-all" title={isFullScreen ? t('header.exitFullscreen') : t('header.fullscreen')}>
                        {isFullScreen ? <ArrowsPointingInIcon className="w-5 h-5" /> : <ArrowsPointingOutIcon className="w-5 h-5" />}
                    </button>
                </div>
            </div>
        </header>
    );
};

export default AppHeader;