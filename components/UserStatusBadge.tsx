import * as React from 'react';
import { CheckBadgeIcon } from './icons';

interface UserStatusBadgeProps {
    status: 'active' | 'suspended' | 'banned';
    isVerified: boolean;
}

const UserStatusBadge: React.FC<UserStatusBadgeProps> = ({ status, isVerified }) => {
    const statusStyles = {
        active: 'bg-green-500/10 text-green-400 border border-green-500/20',
        suspended: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20',
        banned: 'bg-red-500/10 text-red-400 border border-red-500/20',
    };

    return (
        <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${statusStyles[status] || statusStyles.active}`}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
            {isVerified && (
                <span title="Verified User" className="text-blue-400">
                    <CheckBadgeIcon className="w-4 h-4" />
                </span>
            )}
        </div>
    );
};

export default UserStatusBadge;
