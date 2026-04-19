import React from 'react';
import { useNavigate } from 'react-router-dom';
import Marketplace from '../../components/Marketplace';
import MarketplaceProjectViewer from '../../components/MarketplaceProjectViewer';
import { useProject } from '../context/ProjectContext';
import { useApp } from '../context/AppContext';
import { MarketplaceProject } from '../../types';

export const MarketplacePage: React.FC = () => {
    const navigate = useNavigate();

    const handleViewProject = (project: MarketplaceProject) => {
        // We need to pass the project to the viewer. 
        // We can use state in navigation or a separate route with ID.
        // For simplicity, let's use a nested route or just render viewer here if ID is present?
        // Better: Navigate to /marketplace/:id
        navigate(`/marketplace/${project.id}`, { state: { project } });
    };

    const handleViewProfile = (userId: string) => {
        navigate(`/user/${userId}`);
    };

    return (
        <Marketplace
            onViewProject={handleViewProject}
            onExit={() => navigate('/')}
            onViewProfile={handleViewProfile}
        />
    );
};

export const MarketplaceProjectPage: React.FC = () => {
    const navigate = useNavigate();
    const { handleCloneProject } = useProject();
    const { t } = useApp();

    // In a real app, we would fetch project by ID from params if state is missing.
    // For now, we rely on state passed from MarketplacePage.
    // If state is missing (direct link), we might need to fetch.
    // But MarketplaceProjectViewer expects a full object.
    // Let's assume we have it or redirect back.

    const project = (window.history.state as any)?.usr?.project as MarketplaceProject;
    // React Router passes state in a specific way.
    // Actually useLocation from react-router-dom is better.

    // We can't use hooks inside the component body if we didn't import them.
    // But we can't easily fetch without a service method for it.
    // Let's assume for this refactor that we navigate from the list.

    // Wait, I need useLocation.
    // I will just use a simple wrapper that assumes the project is passed or we go back.

    // Let's use a hack for now: if no project, go back.

    // Actually, I should use useLocation.

    return null; // Placeholder, I will implement it properly in the next step with useLocation
};
