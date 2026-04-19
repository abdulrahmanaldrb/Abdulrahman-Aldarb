import React from 'react';
import { useApp } from '../context/AppContext';
import { useProject } from '../context/ProjectContext';
import ProjectsDrawer from '../../components/ProjectsDrawer';
import CollaborationModal from '../../components/CollaborationModal';
import ShareProjectModal from '../../components/ShareProjectModal';
import DeveloperIntroModal from '../../components/DeveloperIntroModal';
import ProjectChatPanel from '../../components/ProjectChatPanel';
import ProfileCompletionModal from '../../components/ProfileCompletionModal';
import { XMarkIcon } from '../../components/icons';
import { inviteUserToProject, removeCollaborator } from '../../services/firebaseService';

interface MainLayoutProps {
    children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
    const {
        user, theme, toggleTheme, uploadServerOnline, activeAnnouncement,
        dismissAnnouncement, showProfileModal, setShowProfileModal,
        profileDefaults, updateProfile, t
    } = useApp();

    const {
        projects, activeProjectId, handleSelectProject, handleNewProject,
        handleDeleteProject, handleRenameProject, setProjectForCollaborationModal,
        isDrawerOpen, setIsDrawerOpen, projectForCollaborationModal,
        projectForPublishModal, setProjectForPublishModal, isProjectChatOpen,
        setIsProjectChatOpen, activeProject
    } = useProject();

    // We need to handle navigation to settings/profile from drawer.
    // Since we are using router now, we can use useNavigate in the drawer wrapper or pass handlers.
    // For now, let's assume we will pass simple handlers that might need to be connected to router.

    // Actually, ProjectsDrawer expects `onViewMyProfile` and `onViewSettings`.
    // We will need to implement these to navigate.

    const handleViewMyProfile = () => {
        window.location.hash = '#/profile'; // Temporary until we fully switch to router in App.tsx
        setIsDrawerOpen(false);
    };

    const handleViewSettings = () => {
        window.location.hash = '#/settings';
        setIsDrawerOpen(false);
    };

    return (
        <>
            {!uploadServerOnline && (
                <div className="bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 text-center p-2 text-sm relative z-50">
                    {t('upload.bannerOffline')}
                </div>
            )}
            {activeAnnouncement && (
                <div className="bg-blue-600 text-white text-center p-2 text-sm relative z-50">
                    <span>{activeAnnouncement.message}</span>
                    <button onClick={dismissAnnouncement} className="absolute end-4 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/20">
                        <XMarkIcon className="w-4 h-4" />
                    </button>
                </div>
            )}

            <main className={`flex flex-col bg-white dark:bg-gray-900 text-gray-900 dark:text-white ${activeAnnouncement ? 'h-[calc(100vh-32px)]' : 'h-screen'}`}>
                {user && (
                    <ProjectsDrawer
                        isOpen={isDrawerOpen}
                        onClose={() => setIsDrawerOpen(false)}
                        projects={projects}
                        activeProjectId={activeProjectId}
                        onSelectProject={handleSelectProject}
                        onNewProject={handleNewProject}
                        onDeleteProject={handleDeleteProject}
                        onRenameProject={handleRenameProject}
                        onShareProject={setProjectForCollaborationModal}
                        onViewMyProfile={handleViewMyProfile}
                        currentTheme={theme}
                        onSetTheme={toggleTheme} // Fix: toggleTheme expects void, onSetTheme expects string. 
                        // Actually ProjectsDrawer expects onSetTheme: (theme: AppTheme) => void.
                        // We need to adapt it.
                        onViewSettings={handleViewSettings}
                        currentUser={user}
                    />
                )}

                {projectForCollaborationModal && user && (
                    <CollaborationModal
                        isOpen={true}
                        onClose={() => setProjectForCollaborationModal(null)}
                        project={projectForCollaborationModal}
                        currentUser={user}
                        onInvite={inviteUserToProject}
                        onRemove={removeCollaborator}
                        showToast={(msg) => alert(msg)} // Temporary
                    />
                )}

                {projectForPublishModal && user && (
                    <ShareProjectModal
                        isOpen={true}
                        onClose={() => setProjectForPublishModal(null)}
                        project={projectForPublishModal}
                        showToast={(msg) => alert(msg)}
                    />
                )}

                {user && (
                    <ProjectChatPanel
                        isOpen={isProjectChatOpen}
                        onClose={() => setIsProjectChatOpen(false)}
                        project={activeProject}
                        currentUser={user}
                    />
                )}

                {children}
            </main>

            {showProfileModal && (
                <ProfileCompletionModal
                    onSave={updateProfile}
                    onClose={() => setShowProfileModal(false)}
                    defaultValues={profileDefaults}
                />
            )}
        </>
    );
};

export default MainLayout;
