import React, { useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import MarketplaceProjectViewer from '../components/MarketplaceProjectViewer';
import { useProject } from '../context/ProjectContext';
import { useApp } from '../context/AppContext';
import { MarketplaceProject } from '../types';

const MarketplaceProjectPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams();
    const { handleCloneProject } = useProject();
    const { t } = useApp();

    const project = location.state?.project as MarketplaceProject;

    useEffect(() => {
        if (!project) {
            navigate('/marketplace');
        }
    }, [project, navigate]);

    if (!project) return null;

    return (
        <MarketplaceProjectViewer
            project={project}
            onClose={() => navigate('/marketplace')}
            onViewProfile={(userId) => navigate(`/user/${userId}`)}
        />
    );
};

export default MarketplaceProjectPage;
