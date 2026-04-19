import React, { useState, useRef, useEffect } from 'react';
import { Allotment } from 'allotment';
import { useApp } from '../context/AppContext';
import { useProject } from '../context/ProjectContext';
import AppHeader from '../components/AppHeader';
import ChatPanel from '../components/ChatPanel';
import Workspace from '../components/Workspace';
import Preview from '../components/Preview';
import DeveloperIntroModal from '../components/DeveloperIntroModal';
import ConsolePanel from '../components/ConsolePanel';
import { useNavigate } from 'react-router-dom';
import { LoadingSpinner, XMarkIcon } from '../components/icons';
import { fixRuntimeError } from '../services/fixerService';

// --- Local Modals ---

const SnapshotsModal: React.FC<{ isOpen: boolean; onClose: () => void; }> = ({ isOpen, onClose }) => {
    const { snapshots, handleRestoreSnapshot } = useProject();
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-gray-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-scale-up border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
                    <h3 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
                        <span>🕰️</span> Time Machine
                    </h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <XMarkIcon className="w-5 h-5 text-gray-500" />
                    </button>
                </div>
                <div className="p-4 max-h-[60vh] overflow-y-auto space-y-2">
                    {snapshots.length === 0 ? (
                        <div className="text-center text-gray-500 py-8">No history available yet.</div>
                    ) : (
                        snapshots.slice().reverse().map((snap) => (
                            <div key={snap.index} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-700/30 hover:bg-blue-50 dark:hover:bg-blue-900/10 border border-transparent hover:border-blue-200 dark:hover:border-blue-800 transition-all group">
                                <div className="flex flex-col">
                                    <span className="font-medium text-gray-800 dark:text-gray-200">{snap.timestamp}</span>
                                    <span className="text-xs text-gray-500">{snap.fileCount} files</span>
                                </div>
                                <button
                                    onClick={() => { handleRestoreSnapshot(snap.index); onClose(); }}
                                    className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 rounded-lg hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-all shadow-sm"
                                >
                                    Restore
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

const MobileQrModal: React.FC<{ isOpen: boolean; onClose: () => void; }> = ({ isOpen, onClose }) => {
    const { handleUploadMobilePreview } = useProject();
    const [url, setUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const { activeProject } = useProject();

    useEffect(() => {
        if (isOpen) {
            // Always fetch fresh URL when opened or project changes
            setLoading(true);
            handleUploadMobilePreview()
                .then(u => {
                    const cacheBustUrl = `${u}?t=${Date.now()}`;
                    setUrl(cacheBustUrl);
                    setLoading(false);
                })
                .catch(e => { setError(e.message); setLoading(false); });
        } else {
            // Reset URL when closed so it re-fetches next time
            setUrl(null);
            setError(null);
        }
    }, [isOpen, activeProject?.id]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
                    <h3 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">📱 Mobile Preview</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <XMarkIcon className="w-5 h-5 text-gray-500" />
                    </button>
                </div>
                <div className="p-8 flex flex-col items-center justify-center text-center">
                    {loading ? (
                        <div className="py-8 flex flex-col items-center gap-4">
                            <LoadingSpinner className="w-10 h-10 text-blue-600" />
                            <p className="text-gray-500">Deploying to Cloud...</p>
                        </div>
                    ) : error ? (
                        <div className="text-red-500 bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
                            <p className="font-bold">Error</p>
                            <p className="text-sm">{error}</p>
                        </div>
                    ) : (
                        <>
                            <div className="bg-white p-4 rounded-xl shadow-inner border border-gray-100 mb-6">
                                <img
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url || '')}`}
                                    alt="QR Code"
                                    className="w-48 h-48 mix-blend-multiply"
                                />
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                                Scan with your phone to view the live project.
                            </p>
                            <a href={url!} target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline break-all">
                                {url}
                            </a>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

const VisualTweakerModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    elementInfo: any;
    onApply: (prompt: string) => void;
}> = ({ isOpen, onClose, elementInfo, onApply }) => {
    const [text, setText] = useState('');
    const [color, setColor] = useState('');
    const [bgColor, setBgColor] = useState('');

    useEffect(() => {
        if (elementInfo) {
            setText(elementInfo.text || '');
            setColor(elementInfo.styles?.color || '');
            setBgColor(elementInfo.styles?.backgroundColor || '');
        }
    }, [elementInfo]);

    if (!isOpen || !elementInfo) return null;

    const handleApply = () => {
        const prompt = `Visual Edit Request for element <${elementInfo.tagName}> (${elementInfo.identifier}):
- Change text content to: "${text}"
- Change text color to: ${color}
- Change background color to: ${bgColor}
Please apply these changes to the code accurately.`;
        onApply(prompt);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-scale-up border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-purple-50 dark:bg-purple-900/20">
                    <h3 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
                        <span>✨</span> Visual Tweaker
                    </h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                        <XMarkIcon className="w-5 h-5 text-gray-500" />
                    </button>
                </div>
                <div className="p-4 space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Element</label>
                        <code className="block w-full p-2 bg-gray-100 dark:bg-gray-900 rounded text-xs text-purple-600 font-mono">
                            {elementInfo.tagName} {elementInfo.identifier}
                        </code>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Text Content</label>
                        <textarea
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            className="w-full p-2 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 outline-none"
                            rows={3}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">TextColor</label>
                            <div className="flex gap-2">
                                <input
                                    type="color"
                                    value={color}
                                    onChange={(e) => setColor(e.target.value)}
                                    className="h-9 w-9 p-1 rounded cursor-pointer"
                                />
                                <input
                                    type="text"
                                    value={color}
                                    onChange={(e) => setColor(e.target.value)}
                                    className="flex-1 p-2 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-xs"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Background</label>
                            <div className="flex gap-2">
                                <input
                                    type="color"
                                    value={bgColor}
                                    onChange={(e) => setBgColor(e.target.value)}
                                    className="h-9 w-9 p-1 rounded cursor-pointer"
                                />
                                <input
                                    type="text"
                                    value={bgColor}
                                    onChange={(e) => setBgColor(e.target.value)}
                                    className="flex-1 p-2 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-xs"
                                />
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={handleApply}
                        className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-purple-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                        Apply Changes 🪄
                    </button>
                </div>
            </div>
        </div>
    );
};

const HomePage: React.FC = () => {
    const { user, t, language } = useApp();
    const {
        activeProject, isLoading, handleSubmitPrompt, handleFileContentChange,
        handleCritiqueRequest, handleStopGeneration, invitations, notifications,
        handleInvitationResponse, handleMarkNotificationAsRead, handleMarkAllNotificationsAsRead,
        handleDownload, setProjectForPublishModal, setProjectForCollaborationModal,
        setIsProjectChatOpen, handleUndo, handleRedo, canUndo, canRedo, setIsDrawerOpen, setPublishMode,
        consoleLogs, addConsoleLog, clearConsoleLogs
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

    // New Feature Modals
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isMobileQrOpen, setIsMobileQrOpen] = useState(false);

    const iframeRef = useRef<HTMLIFrameElement>(null);

    const refreshPreview = () => {
        clearConsoleLogs();
        setPreviewRefreshKey(k => k + 1);
    };

    const handleFileSelect = (fileName: string) => setSelectedFile(fileName);
    const handleFileSelectFromChat = (fileName: string) => {
        setSelectedFile(fileName);
        setActiveTab('code');
    };

    const [isFixing, setIsFixing] = useState(false);

    const handleFixRequest = async (error: string) => {
        if (!activeProject || isFixing) return;
        setIsFixing(true);
        try {
            const fixedFiles = await fixRuntimeError(error, activeProject.files);
            if (fixedFiles.length > 0) {
                // Apply fixes
                for (const file of fixedFiles) {
                    await handleFileContentChange(file.name, file.content);
                }
                // Optional: Notify success (could add a toast system later)
                console.log('Auto-Fix applied successfully');
                refreshPreview();
            } else {
                alert(t('chat.critiqueError')); // Reusing a generic error or add new one
            }
        } catch (e: any) {
            console.error(e);
            alert(`Failed to apply fix: ${e.message || "Unknown error"}`);
        } finally {
            setIsFixing(false);
        }
    };

    // Console & Tweaker State
    // Removed local consoleLogs state in favor of Context
    const [isConsoleOpen, setIsConsoleOpen] = useState(true);
    const [isVisualTweakerActive, setIsVisualTweakerActive] = useState(false);
    const [tweakerElement, setTweakerElement] = useState<any>(null);

    const handleIframeNavigation = React.useCallback((event: MessageEvent) => {
        if (iframeRef.current && event.source !== iframeRef.current.contentWindow) return;
        const { type, path, level, message, info } = event.data;

        if (type === 'navigate' && path && activeProject?.files.some(f => f.name === path)) {
            setPreviewPath(path);
            refreshPreview();
        } else if (type === 'console') {
            addConsoleLog({ type: level || 'log', message, timestamp: Date.now() });
        } else if (type === 'elementSelected') {
            setTweakerElement(info);
            // Don't close tweaker mode immediately, let user edit
        }
    }, [activeProject]);

    // Attach listener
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
                onOpenDrawerRequest={() => setIsDrawerOpen(true)}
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
                <div className="flex-1 min-h-0 bg-transparent">
                    <div className={`h-full w-full ${(!isFullScreen && activeTab === 'code') ? 'block' : 'hidden'}`}>
                        <Workspace
                            files={activeProject?.files || []}
                            onFileSelect={handleFileSelect}
                            selectedFile={selectedFile}
                            onFileContentChange={handleFileContentChange}
                        />
                    </div>
                    <div className={`h-full w-full ${(isFullScreen || activeTab === 'preview') ? 'block' : 'hidden'}`}>
                        <Allotment vertical>
                            <Allotment.Pane>
                                <Preview
                                    files={activeProject?.files || []}
                                    currentPath={previewPath}
                                    iframeRef={iframeRef}
                                    refreshKey={previewRefreshKey}
                                    isMobile={isPreviewMobile}
                                    isVisualTweakerActive={isVisualTweakerActive}
                                />
                            </Allotment.Pane>
                            <Allotment.Pane visible={isConsoleOpen} preferredSize={200} minSize={50}>
                                <ConsolePanel
                                    logs={consoleLogs}
                                    onClear={clearConsoleLogs}
                                    onClose={() => setIsConsoleOpen(false)}
                                    isOpen={isConsoleOpen}
                                    onFixRequest={handleFixRequest}
                                />
                            </Allotment.Pane>
                        </Allotment>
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
                onPublishHosting={() => {
                    if (activeProject) {
                        setPublishMode('web');
                        setProjectForPublishModal(activeProject);
                    }
                }}
                onPublishMarketplace={() => {
                    if (activeProject) {
                        setPublishMode('marketplace');
                        setProjectForPublishModal(activeProject);
                    }
                }}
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
                onToggleConsole={() => setIsConsoleOpen(p => !p)}
                isConsoleOpen={isConsoleOpen}

                // New Handlers
                onShowHistory={() => setIsHistoryOpen(true)}
                onShowMobileQR={() => setIsMobileQrOpen(true)}
                onToggleVisualTweaker={() => setIsVisualTweakerActive(p => !p)}
                isVisualTweakerActive={isVisualTweakerActive}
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

            {/* New Modals */}
            <SnapshotsModal isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} />
            <MobileQrModal isOpen={isMobileQrOpen} onClose={() => setIsMobileQrOpen(false)} />
            <VisualTweakerModal
                isOpen={!!tweakerElement}
                onClose={() => setTweakerElement(null)}
                elementInfo={tweakerElement}
                onApply={(prompt) => {
                    handleSubmitPrompt(prompt);
                    setIsVisualTweakerActive(false); // Turn off after applying (optional)
                }}
            />
        </div>
    );
};

export default HomePage;
