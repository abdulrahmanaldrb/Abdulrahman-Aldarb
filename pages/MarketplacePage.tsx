import React from 'react';
import { useNavigate } from 'react-router-dom';
import Marketplace from '../components/Marketplace';
import { MarketplaceProject } from '../types';

export const MarketplacePage: React.FC = () => {
    const navigate = useNavigate();

    const handleViewProject = (project: MarketplaceProject) => {
        navigate(`/marketplace/${project.id}`, { state: { project } });
    };

    const handleViewProfile = (userId: string) => {
        navigate(`/user/${userId}`);
    };

    return (
        <Marketplace
            onViewProject={handleViewProject}
            onExit={() => navigate('/app')}
            onViewProfile={handleViewProfile}
        />
    );
};
