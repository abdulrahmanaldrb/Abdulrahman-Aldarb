import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import UserProfile from '../../components/UserProfile';
import { MarketplaceProject } from '../../types';

const UserProfilePage: React.FC = () => {
    const navigate = useNavigate();
    const { userId } = useParams();

    if (!userId) return null;

    const handleViewProject = (project: MarketplaceProject) => {
        navigate(`/marketplace/${project.id}`, { state: { project } });
    };

    return (
        <UserProfile
            userId={userId}
            onViewProject={handleViewProject}
            onBack={() => navigate(-1)}
        />
    );
};

export default UserProfilePage;
