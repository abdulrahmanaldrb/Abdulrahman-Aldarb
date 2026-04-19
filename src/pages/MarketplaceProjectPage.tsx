import React, { useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import MarketplaceProjectViewer from '../../components/MarketplaceProjectViewer';
import { useProject } from '../context/ProjectContext';
import { useApp } from '../context/AppContext';
import { MarketplaceProject } from '../../types';

const MarketplaceProjectPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams();
    const { handleCloneProject } = useProject();
    const { t } = useApp();

    const project = location.state?.project as MarketplaceProject;

    useEffect(() => {
        if (!project) {
            // If we don't have the project object (e.g. direct link), we should fetch it.
            // But we don't have a fetchSingleProject service method exposed yet easily.
            // For now, redirect to marketplace.
            navigate('/marketplace');
        }
    }, [project, navigate]);

    if (!project) return null;

    return (
        <MarketplaceProjectViewer
            project={project}
            onBack={() => navigate('/marketplace')}
            onClone={async (p) => {
                await handleCloneProject(p);
                navigate('/');
            }}
            onViewProfile={(userId) => navigate(`/user/${userId}`)}
            showToast={(msg) => alert(msg)}
        />
    );
};

export default MarketplaceProjectPage;
