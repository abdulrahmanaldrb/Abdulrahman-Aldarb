// components/NotificationsPanel.tsx
import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectInvitation, Notification } from '../types';
import { CheckIcon, XMarkIcon, UsersIcon, CheckBadgeIcon, StarIcon, ChatBubbleLeftEllipsisIcon, BellIcon } from './icons';

interface NotificationsPanelProps {
    invitations: ProjectInvitation[];
    notifications: Notification[];
    onRespond: (invitationId: string, accept: boolean) => void;
    onClose: () => void;
    onMarkAsRead: (notificationId: string) => void;
    onMarkAllAsRead: () => void;
}

const NotificationIcon = ({ type }: { type: Notification['type'] | 'project_invitation' }) => {
    switch (type) {
        case 'project_invitation': return <div className="p-2 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"><UsersIcon className="w-5 h-5" /></div>;
        case 'project_approved': return <div className="p-2 rounded-full bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"><CheckBadgeIcon className="w-5 h-5" /></div>;
        case 'new_review': return <div className="p-2 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400"><StarIcon className="w-5 h-5" /></div>;
        case 'review_reply': return <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"><ChatBubbleLeftEllipsisIcon className="w-5 h-5" /></div>;
        case 'account_verified': return <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"><CheckBadgeIcon className="w-5 h-5" /></div>;
        case 'project_rejected': return <div className="p-2 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"><XMarkIcon className="w-5 h-5" /></div>;
        default: return <div className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500"><BellIcon className="w-5 h-5" /></div>;
    }
}

import { useApp } from '../context/AppContext';

// ... (imports)

const NotificationsPanel: React.FC<NotificationsPanelProps> = ({ invitations, notifications, onRespond, onClose, onMarkAsRead, onMarkAllAsRead }) => {
    const { t } = useApp();
    const panelRef = React.useRef<HTMLDivElement>(null);
    const navigate = useNavigate();

    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [onClose]);

    const handleNotificationClick = (notification: Notification) => {
        onMarkAsRead(notification.id);
        if (notification.link) {
            navigate(notification.link);
            onClose();
        }
    };

    const getNotificationMessage = (message: string) => {
        try {
            // Try to parse as JSON first (new format)
            const parsed = JSON.parse(message);
            if (parsed && parsed.key) {
                return t(parsed.key, parsed.params);
            }
        } catch (e) {
            // Not JSON, try to match legacy patterns

            // Pattern 1: Project Approved
            // "Congratulations! Your project "NAME" is now live in the marketplace."
            const approvedMatch = message.match(/Congratulations! Your project "(.*?)" is now live in the marketplace\./);
            if (approvedMatch) {
                return t('notifications.projectApproved', { projectName: approvedMatch[1] });
            }

            // Pattern 2: Project Rejected
            // "Your project "NAME" was not approved for the marketplace."
            const rejectedMatch = message.match(/Your project "(.*?)" was not approved for the marketplace\./);
            if (rejectedMatch) {
                return t('notifications.projectRejected', { projectName: rejectedMatch[1] });
            }

            // Pattern 3: New Review
            // "EMAIL left a RATING-star review on your project "NAME"."
            const reviewMatch = message.match(/(.*?) left a (\d+)-star review on your project "(.*?)"\./);
            if (reviewMatch) {
                return t('notifications.newReview', { email: reviewMatch[1], rating: reviewMatch[2], projectName: reviewMatch[3] });
            }

            // Pattern 4: Review Reply
            // "The creator of "NAME" replied to your review."
            const replyMatch = message.match(/The creator of "(.*?)" replied to your review\./);
            if (replyMatch) {
                return t('notifications.reviewReply', { projectName: replyMatch[1] });
            }

            // Pattern 5: Invitation
            // "EMAIL invited you to collaborate on "NAME"."
            const inviteMatch = message.match(/(.*?) invited you to collaborate on "(.*?)"\./);
            if (inviteMatch) {
                return t('notifications.invitation', { email: inviteMatch[1], projectName: inviteMatch[2] });
            }
        }
        return message;
    };

    const unreadNotifications = notifications.filter(n => !n.isRead);
    const hasUnread = unreadNotifications.length > 0 || invitations.length > 0;

    return (
        <div ref={panelRef} className="absolute top-full ltr:right-0 rtl:left-0 mt-3 w-[450px] max-w-[90vw] bg-white/95 dark:bg-[#1e293b]/95 backdrop-blur-xl border border-gray-200/50 dark:border-gray-700/50 rounded-2xl shadow-2xl z-50 overflow-hidden transform ltr:origin-top-right rtl:origin-top-left transition-all duration-200 animate-in fade-in zoom-in-95">
            <div className="p-4 border-b border-gray-200/50 dark:border-gray-700/50 flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/50">
                <div className="flex items-center gap-2">
                    <h3 className="font-bold text-gray-900 dark:text-white">{invitations.length > 0 || notifications.length > 0 ? t('header.notifications') : t('header.notifications')}</h3>
                    {hasUnread && (
                        <span className="px-2 py-0.5 text-xs font-bold bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 rounded-full">
                            {unreadNotifications.length + invitations.length} new
                        </span>
                    )}
                </div>
                {hasUnread && (
                    <button
                        onClick={onMarkAllAsRead}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                    >
                        Mark all as read
                    </button>
                )}
            </div>

            <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
                {invitations.length === 0 && notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                        <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                            <BellIcon className="w-8 h-8 text-gray-400 dark:text-gray-500" />
                        </div>
                        <p className="text-gray-900 dark:text-white font-medium">No notifications yet</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">We'll let you know when something important happens.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {/* Invitations Section */}
                        {invitations.length > 0 && (
                            <div className="bg-purple-50/50 dark:bg-purple-900/10">
                                <div className="px-4 py-2 text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                                    Invitations
                                </div>
                                {invitations.map(inv => (
                                    <div key={inv.id} className="p-4 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors">
                                        <div className="flex items-start gap-3">
                                            <NotificationIcon type="project_invitation" />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm text-gray-700 dark:text-gray-300" dir="auto">
                                                    {t('notifications.invitation', { email: inv.fromUserEmail, projectName: inv.projectName })}
                                                </p>
                                                <div className="flex gap-2 mt-3">
                                                    <button onClick={() => onRespond(inv.id, true)} className="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors shadow-sm">
                                                        Accept
                                                    </button>
                                                    <button onClick={() => onRespond(inv.id, false)} className="flex-1 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors">
                                                        Decline
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Notifications List */}
                        {notifications.map(noti => (
                            <div
                                key={noti.id}
                                onClick={() => handleNotificationClick(noti)}
                                className={`p-4 cursor-pointer transition-all duration-200 hover:bg-gray-50 dark:hover:bg-gray-800/50 relative group ${!noti.isRead ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''}`}
                            >
                                <div className="flex items-start gap-3">
                                    <NotificationIcon type={noti.type} />
                                    <div className="flex-1 min-w-0">
                                        <p className={`text-sm ${!noti.isRead ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-300'}`} dir="auto">
                                            {getNotificationMessage(noti.message)}
                                        </p>
                                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5 flex items-center gap-1">
                                            {new Date(noti.createdAt?.toDate()).toLocaleString()}
                                        </p>
                                    </div>
                                    {!noti.isRead && (
                                        <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0 shadow-sm shadow-blue-500/50"></div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default NotificationsPanel;