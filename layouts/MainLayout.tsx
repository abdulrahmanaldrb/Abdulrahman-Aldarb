import React from 'react';
import { useApp } from '../context/AppContext';
import { useProject } from '../context/ProjectContext';
import ProjectsDrawer from '../components/ProjectsDrawer';
import CollaborationModal from '../components/CollaborationModal';
import PublishModal from '../components/PublishModal';
import ProjectChatPanel from '../components/ProjectChatPanel';
import ProfileCompletionModal from '../components/ProfileCompletionModal';
import { XMarkIcon } from '../components/icons';
import { inviteUserToProject, removeCollaborator } from '../services/firebaseService';

import { useNavigate } from 'react-router-dom';
import { logOut } from '../services/authService';

interface MainLayoutProps {
    children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
    const navigate = useNavigate();
    const {
        user, theme, toggleTheme, activeAnnouncement,
        dismissAnnouncement, showProfileModal, setShowProfileModal,
        profileDefaults, updateProfile, t, setUser, setIsAdmin
    } = useApp();

    const {
        projects, activeProjectId, handleSelectProject, handleNewProject,
        handleDeleteProject, handleRenameProject, setProjectForCollaborationModal,
        isDrawerOpen, setIsDrawerOpen, projectForCollaborationModal,
        projectForPublishModal, setProjectForPublishModal, isProjectChatOpen,
        setIsProjectChatOpen, activeProject, publishMode
    } = useProject();

    const handleViewMyProfile = () => {
        // User requested redirect to settings page for profile management
        navigate('/profile');
        setIsDrawerOpen(false);
    };

    const handleViewSettings = () => {
        navigate('/settings');
        setIsDrawerOpen(false);
    };

    const handleLogout = async () => {
        await logOut();
        // Force clear state to handle admin/mock users that don't trigger Firebase auth changes
        setUser(null);
        setIsAdmin(false);
        setIsDrawerOpen(false);
        navigate('/');
    };

    return (
        <>
            {activeAnnouncement && (
                <div className="bg-blue-600 text-white text-center p-2 text-sm relative z-50">
                    <span>{activeAnnouncement.message}</span>
                    <button onClick={dismissAnnouncement} className="absolute end-4 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/20">
                        <XMarkIcon className="w-4 h-4" />
                    </button>
                </div>
            )}

            <main className={`flex flex-col bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm text-gray-900 dark:text-white ${activeAnnouncement ? 'h-[calc(100vh-32px)]' : 'h-screen'} transition-colors duration-300`}>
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
                        onSetTheme={toggleTheme}
                        onViewSettings={handleViewSettings}
                        currentUser={user}
                        onLogout={handleLogout}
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
                    <PublishModal
                        isOpen={true}
                        onClose={() => setProjectForPublishModal(null)}
                        project={projectForPublishModal}
                        showToast={(msg) => alert(msg)}
                        initialTab={publishMode}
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
