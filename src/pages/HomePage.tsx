import React, { useState, useRef, useEffect } from 'react';
import { Allotment } from 'allotment';
import { useApp } from '../context/AppContext';
import { useProject } from '../context/ProjectContext';
import AppHeader from '../components/AppHeader';
import ChatPanel from '../../components/ChatPanel';
import Workspace from '../../components/Workspace';
import Preview from '../../components/Preview';
import DeveloperIntroModal from '../../components/DeveloperIntroModal';
import { useNavigate } from 'react-router-dom';

const HomePage: React.FC = () => {
    const { user, t, language } = useApp();
    const {
        activeProject, isLoading, handleSubmitPrompt, handleFileContentChange,
        handleCritiqueRequest, handleStopGeneration, invitations, notifications,
        handleInvitationResponse, handleMarkNotificationAsRead, handleMarkAllNotificationsAsRead,
        handleDownload, setProjectForPublishModal, setProjectForCollaborationModal,
        setIsProjectChatOpen, handleUndo, handleRedo, canUndo, canRedo
    } = useProject();

    const navigate = useNavigate();

    // Local UI State
    const [activeTab, setActiveTab] = useState<'code' | 'preview'>('preview');
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [isPreviewMobile, setIsPreviewMobile] = useState(false);
    const [previewPath, setPreviewPath] = useState<string | null>('index.html');
    const [selectedFile, setSelectedFile] = useState<string | null>(null);
    const [previewRefreshKey, setPreviewRefreshKey] = useState(0);
    const [isIntroModalOpen, setIsIntroModalOpen] = useState(false);

    const iframeRef = useRef<HTMLIFrameElement>(null);

    const refreshPreview = () => setPreviewRefreshKey(k => k + 1);

    const handleFileSelect = (fileName: string) => setSelectedFile(fileName);
    const handleFileSelectFromChat = (fileName: string) => {
        setSelectedFile(fileName);
        setActiveTab('code');
    };

    const handleIframeNavigation = React.useCallback((event: MessageEvent) => {
        if (event.source !== iframeRef.current?.contentWindow) return;
        const { type, path } = event.data;
        if (type === 'navigate' && path && activeProject?.files.some(f => f.name === path)) {
            setPreviewPath(path);
            refreshPreview();
        }
    }, [activeProject]);

    useEffect(() => {
        window.addEventListener('message', handleIframeNavigation);
        return () => window.removeEventListener('message', handleIframeNavigation);
    }, [handleIframeNavigation]);

    // Panes
    const chatPane = (
        <Allotment.Pane preferredSize={400} minSize={350} visible={!isFullScreen}>
            <ChatPanel
                messages={activeProject?.chatHistory || []}
                isLoading={isLoading}
                onSubmit={handleSubmitPrompt}
                onSuggestionClick={handleSubmitPrompt}
                onFileSelect={handleFileSelectFromChat}
                activeProjectName={activeProject?.name || '...'}
                onOpenDrawerRequest={() => { /* Handled by layout/drawer button usually, but here chat panel might have a button? */ }}
                onLogout={() => { /* Handled in drawer */ }}
                userEmail={user?.email || null}
                isChatDisabled={!activeProject}
                onCritiqueRequest={handleCritiqueRequest}
                onStopGeneration={handleStopGeneration}
            />
        </Allotment.Pane>
    );

    const editorPane = (
        <Allotment.Pane>
            <div className="flex-1 flex flex-col min-w-0 h-full">
                <div className="flex-1 min-h-0 bg-gray-100 dark:bg-gray-800">
                    <div className={`h-full w-full ${(!isFullScreen && activeTab === 'code') ? 'block' : 'hidden'}`}>
                        <Workspace
                            files={activeProject?.files || []}
                            onFileSelect={handleFileSelect}
                            selectedFile={selectedFile}
                            onFileContentChange={handleFileContentChange}
                        />
                    </div>
                    <div className={`h-full w-full ${(isFullScreen || activeTab === 'preview') ? 'block' : 'hidden'}`}>
                        <Preview
                            files={activeProject?.files || []}
                            currentPath={previewPath}
                            iframeRef={iframeRef}
                            refreshKey={previewRefreshKey}
                            isMobile={isPreviewMobile}
                        />
                    </div>
                </div>
            </div>
        </Allotment.Pane>
    );

    return (
        <div className="flex flex-col h-full">
            <AppHeader
                onShowIntro={() => setIsIntroModalOpen(true)}
                onDownload={handleDownload}
                toggleMobilePreview={() => setIsPreviewMobile(p => !p)}
                isMobilePreview={isPreviewMobile}
                toggleFullScreen={() => setIsFullScreen(p => !p)}
                isFullScreen={isFullScreen}
                invitations={invitations}
                notifications={notifications}
                onRespondToInvitation={handleInvitationResponse}
                onPublish={() => activeProject && setProjectForPublishModal(activeProject)}
                onCollaborate={() => activeProject && setProjectForCollaborationModal(activeProject)}
                onToggleProjectChat={() => setIsProjectChatOpen(p => !p)}
                onMarkNotificationAsRead={handleMarkNotificationAsRead}
                onMarkAllNotificationsAsRead={handleMarkAllNotificationsAsRead}
                isActionDisabled={!activeProject}
                onViewMarketplace={() => navigate('/marketplace')}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                onUndo={handleUndo}
                onRedo={handleRedo}
                canUndo={canUndo}
                canRedo={canRedo}
                onRefresh={refreshPreview}
                previewPath={previewPath}
                onSetPreviewPath={setPreviewPath}
                projectFiles={activeProject?.files || []}
            />

            <div className="flex-1 min-h-0">
                <Allotment>
                    {language === 'ar' ? editorPane : chatPane}
                    {language === 'ar' ? chatPane : editorPane}
                </Allotment>
            </div>

            {isIntroModalOpen && user && (
                <DeveloperIntroModal
                    isOpen={isIntroModalOpen}
                    onClose={() => setIsIntroModalOpen(false)}
                    userName={user.email.split('@')[0]}
                />
            )}
        </div>
    );
};

export default HomePage;
