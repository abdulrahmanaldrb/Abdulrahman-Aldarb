import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ProjectInvitation, Notification, ProjectFile } from '../../types';
import {
    ArrowLeftIcon, ArrowRightIcon, RefreshIcon, ArrowDownTrayIcon,
    DevicePhoneMobileIcon, ArrowsPointingOutIcon, ArrowsPointingInIcon,
    InformationCircleIcon, StoreIcon, BellIcon, PublishIcon, UsersIcon,
    ChatBubbleLeftEllipsisIcon
} from '../../components/icons';
import NotificationsPanel from '../../components/NotificationsPanel';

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
    onPublish: () => void;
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
}

const AppHeader: React.FC<AppHeaderProps> = ({
    onShowIntro, onDownload,
    toggleMobilePreview, isMobilePreview,
    toggleFullScreen, isFullScreen,
    invitations, notifications, onRespondToInvitation,
    onPublish, onCollaborate, onToggleProjectChat,
    onMarkNotificationAsRead, onMarkAllNotificationsAsRead,
    isActionDisabled, onViewMarketplace,
    activeTab, setActiveTab, onUndo, onRedo, canUndo, canRedo, onRefresh, previewPath, onSetPreviewPath, projectFiles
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
                alert(t('header.fileNotFoundToast')); // Simple alert for now
            }
            e.currentTarget.blur();
        }
    };

    return (
        <header className="flex-shrink-0 bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between px-4 h-[49px] gap-4">
            {/* Left Section */}
            <div className="flex items-center">
                <button onClick={() => setActiveTab('code')} className={`px-3 py-1 text-sm rounded-s-md transition-colors ${activeTab === 'code' && !isFullScreen ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600'}`}>{t('header.codeTab')}</button>
                <button onClick={() => setActiveTab('preview')} className={`px-3 py-1 text-sm rounded-e-md transition-colors ${activeTab === 'preview' || isFullScreen ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600'}`}>{t('header.previewTab')}</button>
            </div>

            {/* Center Section: Preview Controls */}
            <div className={`flex items-center gap-4 flex-grow justify-center transition-opacity duration-300 ${activeTab === 'preview' || isFullScreen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                <div className="flex items-center gap-1">
                    <button onClick={onUndo} className="p-1.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed" disabled={!canUndo} title={t('header.undo')}><ArrowLeftIcon className="w-4 h-4" /></button>
                    <button onClick={onRedo} className="p-1.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed" disabled={!canRedo} title={t('header.redo')}><ArrowRightIcon className="w-4 h-4" /></button>
                    <button onClick={onRefresh} className="p-1.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700" title={t('header.refresh')}><RefreshIcon className="w-4 h-4" /></button>
                </div>
                <input
                    type="text"
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    onKeyDown={handlePathKeyDown}
                    onBlur={() => setLocalPath(previewPath || '')}
                    className="flex-1 bg-white dark:bg-gray-900 rounded-md px-3 py-1 text-sm text-gray-700 dark:text-gray-300 truncate max-w-xs text-center border border-gray-200 dark:border-gray-700 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    placeholder="index.html"
                />
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-2">
                <button
                    onClick={onViewMarketplace}
                    className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold transition-all shadow-lg hover:shadow-purple-500/50 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-75"
                    title={t('header.marketplace')}
                >
                    <StoreIcon className="w-5 h-5" />
                    <span>{t('header.marketplace')}</span>
                </button>
                <button onClick={onShowIntro} className="p-2 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700" title={t('header.aboutDeveloper')}><InformationCircleIcon className="w-5 h-5" /></button>
                <button
                    onClick={onPublish}
                    disabled={isActionDisabled}
                    className="p-2 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={t('header.publish')}
                >
                    <PublishIcon className="w-5 h-5" />
                </button>
                <button
                    onClick={onCollaborate}
                    disabled={isActionDisabled}
                    className="p-2 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={t('header.collaborate')}
                >
                    <UsersIcon className="w-5 h-5" />
                </button>
                <button
                    onClick={onToggleProjectChat}
                    disabled={isActionDisabled}
                    className="p-2 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={t('header.projectChat')}
                >
                    <ChatBubbleLeftEllipsisIcon className="w-5 h-5" />
                </button>
                <button onClick={onDownload} className="p-2 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700" title={t('header.download')}><ArrowDownTrayIcon className="w-5 h-5" /></button>

                <div className="relative border-s border-gray-200 dark:border-gray-700 ms-2 ps-2">
                    <button onClick={() => setIsNotificationsOpen(p => !p)} className="p-2 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700" title={t('header.notifications')}>
                        <BellIcon className="w-5 h-5" />
                        {totalNotifications > 0 && <span className="absolute top-1 end-1 block h-4 w-4 text-xs flex items-center justify-center rounded-full bg-red-500 text-white ring-2 ring-gray-100 dark:ring-gray-800">{totalNotifications}</span>}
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

                <div className="flex items-center gap-1 border-s border-gray-200 dark:border-gray-700 ps-2">
                    <button onClick={toggleMobilePreview} className={`p-1.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700 ${isMobilePreview ? 'text-blue-500 dark:text-blue-400' : ''}`} title={t('header.mobileView')}><DevicePhoneMobileIcon className="w-5 h-5" /></button>
                    <button onClick={toggleFullScreen} className="p-1.5 rounded-md hover:bg-gray-300 dark:hover:bg-gray-700" title={isFullScreen ? t('header.exitFullscreen') : t('header.fullscreen')}>{isFullScreen ? <ArrowsPointingInIcon className="w-5 h-5" /> : <ArrowsPointingOutIcon className="w-5 h-5" />}</button>
                </div>
            </div>
            <style>{`
                @keyframes fade-in-out {
                    0% { opacity: 0; transform: translate(-50%, 10px); }
                    15% { opacity: 1; transform: translate(-50%, 0); }
                    85% { opacity: 1; transform: translate(-50%, 0); }
                    100% { opacity: 0; transform: translate(-50%, 10px); }
                }
                .animate-fade-in-out {
                    animation: fade-in-out 3s ease-out forwards;
                }
           `}</style>
        </header>
    )
};

export default AppHeader;
