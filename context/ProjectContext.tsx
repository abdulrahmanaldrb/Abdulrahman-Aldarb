import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { Project, ChatMessage, ProjectFile, ProjectInvitation, Notification, MarketplaceProject, ConsoleLog } from '../types';
import { createNewProject } from '../constants';
import { useApp } from './AppContext';
import {
    onProjectsSnapshot, saveProject, deleteProject, updateProject,
    inviteUserToProject, onInvitationsSnapshot, respondToInvitation,
    removeCollaborator, onNotificationsSnapshot, markNotificationAsRead,
    markAllNotificationsAsRead, cloneMarketplaceProject, uploadMobilePreview
} from '../services/firebaseService';
import { generateCodeStream, generateCritique } from '../services/geminiService';
import { useSupabase } from './SupabaseContext';
import { executeAdminSQL } from '../services/supabaseSqlService';
import JSZip from 'jszip';
import saveAs from 'file-saver';

// --- Helper Functions ---

const bundleProjectToHTML = (files: ProjectFile[]): string => {
    // defaults
    const htmlFile = files.find(f => f.name.endsWith('index.html')) || files.find(f => f.name.endsWith('.html'));
    if (!htmlFile) return '<html><body><h1>No Index HTML found</h1></body></html>';

    let htmlContent = htmlFile.content;

    // 1. Inject Styles (CSS)
    files.filter(f => f.name.endsWith('.css')).forEach(cssFile => {
        const fileName = cssFile.name.split('/').pop();
        const cssBlock = `<style>\n/* ${cssFile.name} */\n${cssFile.content}\n</style>`;
        const linkRegex = new RegExp(`<link[^>]*href=["'](.*?${fileName})["'][^>]*>`, 'gi');

        if (linkRegex.test(htmlContent)) {
            htmlContent = htmlContent.replace(linkRegex, cssBlock);
        } else {
            // Append to head if not found
            if (htmlContent.includes('</head>')) {
                htmlContent = htmlContent.replace('</head>', cssBlock + '\n</head>');
            }
        }
    });

    // 2. Inject Scripts (JS)
    // We filter for JS files not named 'supabase.js' if we handle it specially, but usually we just bundle all.
    files.filter(f => f.name.endsWith('.js') || f.name.endsWith('.ts') || f.name.endsWith('.tsx')).forEach(jsFile => {
        // Skip converting TSX for now, assuming vanilla JS or compiled.
        // If it's pure vanilla structure as we mandate:
        const fileName = jsFile.name.split('/').pop();
        // Check if module to determine injection type
        const isModule = jsFile.content.includes('import ') || jsFile.content.includes('export ');
        const typeAttr = isModule ? 'type="module"' : '';

        const scriptBlock = `<script ${typeAttr}>\n// ${jsFile.name}\n${jsFile.content}\n</script>`;
        const scriptRegex = new RegExp(`<script[^>]*src=["'](.*?${fileName})["'][^>]*>[\s\S]*?<\/script>`, 'gi');

        if (scriptRegex.test(htmlContent)) {
            htmlContent = htmlContent.replace(scriptRegex, scriptBlock);
        } else {
            if (htmlContent.includes('</body>')) {
                htmlContent = htmlContent.replace('</body>', scriptBlock + '\n</body>');
            }
        }
    });

    return htmlContent;
};

interface ProjectContextType {
    projects: Project[];
    activeProjectId: string | null;
    activeProject: Project | null;
    setActiveProjectId: (id: string | null) => void;
    invitations: ProjectInvitation[];
    notifications: Notification[];
    isLoading: boolean;
    isDrawerOpen: boolean;
    setIsDrawerOpen: (open: boolean) => void;
    handleNewProject: () => Promise<void>;
    handleSelectProject: (id: string) => void;
    handleDeleteProject: (id: string) => Promise<void>;
    handleRenameProject: (id: string, newName: string) => Promise<void>;
    handleUndo: () => Promise<void>;
    handleRedo: () => Promise<void>;
    canUndo: boolean;
    canRedo: boolean;
    handleSubmitPrompt: (prompt: string, images?: string[]) => Promise<void>;
    handleStopGeneration: () => void;
    handleCritiqueRequest: () => Promise<void>;
    handleFileContentChange: (fileName: string, newContent: string) => Promise<void>;
    handleCloneProject: (project: MarketplaceProject) => Promise<void>;
    handleInvitationResponse: (id: string, accept: boolean) => Promise<void>;
    handleMarkNotificationAsRead: (id: string) => Promise<void>;
    handleMarkAllNotificationsAsRead: () => Promise<void>;
    handleDownload: () => Promise<void>;
    projectForCollaborationModal: Project | null;
    setProjectForCollaborationModal: (p: Project | null) => void;
    projectForPublishModal: Project | null;
    setProjectForPublishModal: (p: Project | null) => void;
    publishMode: 'web' | 'marketplace';
    setPublishMode: (mode: 'web' | 'marketplace') => void;
    isProjectChatOpen: boolean;
    setIsProjectChatOpen: (open: boolean) => void;

    // New Features
    snapshots: { index: number; timestamp: string; fileCount: number }[];
    handleRestoreSnapshot: (index: number) => Promise<void>;
    handleUploadMobilePreview: () => Promise<string>; // Returns URL

    // Console Integration
    consoleLogs: ConsoleLog[];
    addConsoleLog: (log: ConsoleLog) => void;
    clearConsoleLogs: () => void;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

// Helper to parse streaming files
function parseStreamingFiles(jsonArrayContent: string): ProjectFile[] {
    const files: ProjectFile[] = [];
    const objectStrings = jsonArrayContent.split(/,(?=\s*\{)/);

    objectStrings.forEach(objStr => {
        let currentObjStr = objStr.trim();
        const nameMatch = currentObjStr.match(/"name"\s*:\s*"(.*?)"/);
        const langMatch = currentObjStr.match(/"language"\s*:\s*"(.*?)"/);
        const contentMatch = currentObjStr.match(/"content"\s*:\s*"(.*)/s);

        if (nameMatch && langMatch && contentMatch) {
            const name = nameMatch[1];
            const language = langMatch[1];
            let content = contentMatch[1];

            let closingQuoteIndex = -1;
            let isEscaped = false;
            for (let i = 0; i < content.length; i++) {
                if (content[i] === '\\' && !isEscaped) {
                    isEscaped = true;
                    continue;
                }
                if (content[i] === '"' && !isEscaped) {
                    const nextChar = content.substring(i + 1).trim().charAt(0);
                    if (nextChar === '}' || nextChar === '') {
                        closingQuoteIndex = i;
                        break;
                    }
                }
                isEscaped = false;
            }

            if (closingQuoteIndex !== -1) {
                content = content.substring(0, closingQuoteIndex);
            } else {
                const endSyntaxMatch = content.match(/("\s*\}\s*\]?\s*\}?)$/);
                if (endSyntaxMatch) {
                    content = content.substring(0, endSyntaxMatch.index);
                }
            }

            content = content.replace(/\\n/g, '\n')
                .replace(/\\t/g, '\t')
                .replace(/\\"/g, '"')
                .replace(/\\\\/g, '\\');

            files.push({ name, language, content });
        }
    });

    return files;
}

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user, t, language } = useApp();
    const { supabase, supabaseProjectUrl, supabaseServiceRoleKey, isConfigured: isSupabaseConfigured } = useSupabase();

    const [projects, setProjects] = useState<Project[]>([]);
    const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
    const [invitations, setInvitations] = useState<ProjectInvitation[]>([]);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [projectForCollaborationModal, setProjectForCollaborationModal] = useState<Project | null>(null);
    const [projectForPublishModal, setProjectForPublishModal] = useState<Project | null>(null);
    const [publishMode, setPublishMode] = useState<'web' | 'marketplace'>('web');
    const [isProjectChatOpen, setIsProjectChatOpen] = useState(false);

    // Console State
    const [consoleLogs, setConsoleLogs] = useState<ConsoleLog[]>([]);

    const abortControllerRef = useRef<AbortController | null>(null);

    const activeProject = projects.find(p => p.id === activeProjectId) ?? null;
    const canUndo = activeProject ? activeProject.previewHistory.position > 0 : false;
    const canRedo = activeProject ? activeProject.previewHistory.position < activeProject.previewHistory.stack.length - 1 : false;

    // Computed Snapshots for UI
    const snapshots = React.useMemo(() => {
        if (!activeProject) return [];
        return activeProject.previewHistory.stack.map((item, index) => {
            let fileCount = 0;
            let timestampVal = 0;
            try {
                const parsed = JSON.parse(item);
                if (Array.isArray(parsed)) {
                    // Backward compatibility for old snapshots without timestamp
                    fileCount = parsed.length;
                    // Approximate timestamp? No, just leave 0 or use current index as proxy
                } else {
                    fileCount = parsed.files?.length || 0;
                    timestampVal = parsed.timestamp || 0;
                }
            } catch (e) { }

            const dateStr = timestampVal
                ? new Date(timestampVal).toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                : `#${index + 1}`;

            return {
                index,
                timestamp: timestampVal ? dateStr : `Snapshot #${index + 1}`,
                fullDate: timestampVal ? new Date(timestampVal).toLocaleString() : '',
                fileCount
            };
        });
    }, [activeProject, language]);

    // Real-time listeners
    useEffect(() => {
        if (!user) {
            setProjects([]);
            setActiveProjectId(null);
            return;
        }
        const unsubscribeProjects = onProjectsSnapshot((userProjects) => {
            // [SELF-HEALING] Detect and fix corrupted projects
            const validatedProjects = userProjects.map(p => {
                if (!Array.isArray(p.files)) {
                    console.warn(`[Self-Healing] Project "${p.name}" has corrupted files. Attempting to restore from history...`);
                    // Try to recover from the last history item
                    if (p.previewHistory && Array.isArray(p.previewHistory.stack) && p.previewHistory.stack.length > 0) {
                        try {
                            const lastSnapshot = p.previewHistory.stack[p.previewHistory.position];
                            const parsed = JSON.parse(lastSnapshot);
                            const recoveredFiles = Array.isArray(parsed) ? parsed : parsed.files;

                            if (Array.isArray(recoveredFiles)) {
                                console.log(`[Self-Healing] Successfully recovered files for "${p.name}" from snapshot.`);
                                // Note: We are only updating local state here. 
                                // Ideally we should save this back to DB, but let's avoid auto-writes for now to be safe.
                                return { ...p, files: recoveredFiles };
                            }
                        } catch (e) {
                            console.error('[Self-Healing] Failed to recover from history:', e);
                        }
                    }
                    // If all else fails, return empty array to prevent crashes
                    return { ...p, files: [] };
                }
                return p;
            });

            if (activeProjectId && !validatedProjects.some(p => p.id === activeProjectId)) {
                setActiveProjectId(validatedProjects[0]?.id || null);
            }
            if (projects.length === 0 && validatedProjects.length > 0 && !activeProjectId) {
                const lastActiveId = localStorage.getItem('lastActiveProjectId');
                setActiveProjectId((lastActiveId && validatedProjects.some(p => p.id === lastActiveId)) ? lastActiveId : validatedProjects[0].id);
            }
            setProjects(validatedProjects);
        });

        const unsubscribeInvitations = onInvitationsSnapshot(setInvitations);
        const unsubscribeNotifications = onNotificationsSnapshot(setNotifications);

        if (activeProjectId) {
            setConsoleLogs([]); // Clear logs when switching projects
        }

        return () => {
            unsubscribeProjects();
            unsubscribeInvitations();
            unsubscribeNotifications();
        };
    }, [user, activeProjectId]);

    useEffect(() => {
        if (activeProjectId) {
            localStorage.setItem('lastActiveProjectId', activeProjectId);
        }
    }, [activeProjectId]);

    // Actions
    const handleNewProject = async () => {
        if (!user) return;
        const newProjectName = `${t('projects.newProjectName')} ${projects.length + 1}`;
        const newProject = createNewProject(newProjectName, user.uid, user.email, t);
        await saveProject(newProject);
        setActiveProjectId(newProject.id);
        setIsDrawerOpen(false);
    };

    const handleSelectProject = (id: string) => {
        setActiveProjectId(id);
        setIsDrawerOpen(false);
    };

    const handleDeleteProject = async (id: string) => {
        if (projects.length <= 1) throw new Error(t('toasts.deleteOnlyProjectError'));
        await deleteProject(id);
    };

    const handleRenameProject = async (id: string, newName: string) => {
        setProjects(prev => prev.map(p => p.id === id ? { ...p, name: newName } : p));
        await updateProject(id, { name: newName });
    };

    const updateProjectHistory = (project: Project, newFiles: ProjectFile[]): Project => {
        const history = project.previewHistory;
        const newStack = history.stack.slice(0, history.position + 1);
        // Store with timestamp for "History with Dates" feature
        newStack.push(JSON.stringify({ files: newFiles, timestamp: Date.now() }));
        return {
            ...project,
            previewHistory: {
                stack: newStack,
                position: newStack.length - 1,
            },
        };
    };

    const handleUndo = async () => {
        if (!activeProject || !canUndo) return;
        const history = activeProject.previewHistory;
        const newPosition = history.position - 1;
        const newFiles = JSON.parse(history.stack[newPosition]);
        const newHistory = { ...history, position: newPosition };
        await updateProject(activeProjectId!, { files: newFiles, previewHistory: newHistory });
    };

    const handleRedo = async () => {
        if (!activeProject || !canRedo) return;
        const history = activeProject.previewHistory;
        const newPosition = history.position + 1;
        const newFiles = JSON.parse(history.stack[newPosition]);
        const newHistory = { ...history, position: newPosition };
        await updateProject(activeProjectId!, { files: newFiles, previewHistory: newHistory });
    };

    const handleRestoreSnapshot = async (index: number) => {
        if (!activeProject) return;
        const history = activeProject.previewHistory;
        if (index < 0 || index >= history.stack.length) return;

        const raw = JSON.parse(history.stack[index]);
        // Handle both formats
        const newFiles = Array.isArray(raw) ? raw : raw.files;

        const newHistory = { ...history, position: index };

        // Optimistic update
        setProjects(prev => prev.map(p => p.id === activeProjectId ? { ...p, files: newFiles, previewHistory: newHistory } : p));
        await updateProject(activeProjectId!, { files: newFiles, previewHistory: newHistory });
    };

    const handleUploadMobilePreview = async (): Promise<string> => {
        if (!activeProject) throw new Error("No active project");
        const bundledHTML = bundleProjectToHTML(activeProject.files);
        return await uploadMobilePreview(activeProject.id, bundledHTML);
    };

    const handleStopGeneration = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            setIsLoading(false);
        }
    };

    const handleSubmitPrompt = async (prompt: string, images?: string[]) => {
        if (!activeProject) return;

        const preStreamProjectState = {
            files: activeProject.files,
            chatHistory: activeProject.chatHistory
        };

        setIsLoading(true);
        const userMessage: ChatMessage = { role: 'user', content: prompt, images };
        const modelMessage: ChatMessage = { role: 'model', content: '', attachedFiles: [] };

        const updatedChatHistory = [...activeProject.chatHistory, userMessage, modelMessage];
        setProjects(projects.map(p => p.id === activeProjectId ? { ...p, chatHistory: updatedChatHistory } : p));

        // Auto-rename project if this is the first message
        if (activeProject.chatHistory.length === 0) {
            // Fire and forget - don't await
            import('../services/geminiService').then(({ generateProjectTitle }) => {
                generateProjectTitle(prompt).then(newTitle => {
                    if (newTitle && activeProjectId) {
                        handleRenameProject(activeProjectId, newTitle);
                    }
                });
            });
        }

        abortControllerRef.current = new AbortController();
        let fullStreamText = '';

        const handleStreamChunk = (chunkText: string) => {
            fullStreamText += chunkText;
            let currentContent = '';
            let currentFiles: ProjectFile[] = [];
            const jsonBlockStart = fullStreamText.indexOf('```json');
            const jsonBlockEnd = fullStreamText.lastIndexOf('```');

            if (jsonBlockStart === -1) {
                currentContent = fullStreamText;
            } else {
                currentContent = fullStreamText.substring(0, jsonBlockStart);
                let jsonBuffer = fullStreamText.substring(jsonBlockStart + 7, jsonBlockEnd > jsonBlockStart ? jsonBlockEnd : undefined);
                try {
                    const filesMatch = jsonBuffer.match(/"files"\s*:\s*\[\s*([\s\S]*)/);
                    if (filesMatch && filesMatch[1]) {
                        currentFiles = parseStreamingFiles(filesMatch[1]);
                    }
                } catch (e) { }

                if (jsonBlockEnd > jsonBlockStart) {
                    currentContent += fullStreamText.substring(jsonBlockEnd + 3);
                }
            }

            setProjects(prevProjects => prevProjects.map(p => {
                if (p.id !== activeProjectId) return p;
                const updatedFilesMap = new Map(p.files.map(f => [f.name, f]));
                currentFiles.forEach(file => updatedFilesMap.set(file.name, file));
                const mergedFiles = Array.from(updatedFilesMap.values());
                const newHistory = [...p.chatHistory];
                const lastMsg = newHistory[newHistory.length - 1];
                if (lastMsg?.role === 'model') {
                    lastMsg.content = currentContent;
                    lastMsg.attachedFiles = currentFiles;
                }
                return { ...p, files: mergedFiles, chatHistory: newHistory };
            }));
        };

        // Helper to sanitize data for Firebase (remove undefined)
        const sanitizeForFirebase = (obj: any) => JSON.parse(JSON.stringify(obj));

        try {
            // [SYSTEM INJECTION]
            // We inject system info and capabilities
            const systemInjection = `\n\n[SYSTEM INFO]\n` +
                `Supabase Configured: ${isSupabaseConfigured ? 'YES' : 'NO'}.\n` +
                `Console Monitoring: ACTIVE. You have real-time access to the user's browser console errors. ` +
                `If the user asks to "check the console" or "fix bugs", ALWAYS refer to the [RECENT CONSOLE ERRORS] section below.\n` +
                (isSupabaseConfigured
                    ? "You HAVE access to the user's Supabase project. If the user needs a database, generate a file named 'supabase.sql' with the necessary SQL (Tables + RLS). The system will automatically execute it. Do not ask the user to run it."
                    : "You do NOT have access to Supabase. If the user asks for a feature requiring a database, PAUSE planning and instruct them to configure 'Supabase Project URL' and 'Service Role Key' in the Settings page first.");

            // [CONSOLE LOG INJECTION] (Added)
            // We append the last 5 unique error logs to help the AI debug.
            const uniqueErrors = consoleLogs
                .filter(l => l.type === 'error')
                .map(l => l.message)
                .filter((v, i, a) => a.indexOf(v) === i) // unique
                .slice(-5);

            const consoleContext = `\n\n[RECENT CONSOLE ERRORS]\n` +
                (uniqueErrors.length > 0
                    ? `The user's browser console reported these errors recently (potentially relevant):\n${uniqueErrors.map(e => `- ${e}`).join('\n')}\nUse these to fix the code.`
                    : `(No recent errors detected in the console). You can tell the user the console is clean.`);

            const promptForAI = prompt + systemInjection + consoleContext;

            const response = await generateCodeStream(promptForAI, activeProject.files, activeProject.chatHistory, language, handleStreamChunk, abortControllerRef.current.signal, images);
            const { files, rawMarkdown } = response;
            const finalModelMessage: ChatMessage = {
                role: 'model',
                content: rawMarkdown,
                suggestions: response.responseMessage.suggestions,
                attachedFiles: files
            };
            const finalChatHistory = [...updatedChatHistory.slice(0, -1), finalModelMessage];

            // [SUPABASE AUTO-EXECUTION]
            const supabaseFile = response.files?.find(f => f.name === 'supabase.sql');
            let executionMessage = '';

            if (supabaseFile) {
                if (isSupabaseConfigured) {
                    try {
                        const result = await executeAdminSQL(
                            supabaseProjectUrl!,
                            supabaseServiceRoleKey!,
                            supabaseFile.content
                        );

                        if (result.success) {
                            executionMessage = `\n\n✅ **System**: Supabase SQL executed successfully! Tables and RLS policies have been applied.`;
                        } else {
                            executionMessage = `\n\n❌ **System**: Failed to execute Supabase SQL.\nError: ${result.error}`;
                        }
                    } catch (err: any) {
                        executionMessage = `\n\n❌ **System**: Critical error executing SQL: ${err.message}`;
                    }
                } else {
                    executionMessage = `\n\n⚠️ **System**: 'supabase.sql' was generated but keys are missing. Please configure Supabase in Settings to apply these changes.`;
                }

                // Append execution status to the model's message
                finalModelMessage.content += executionMessage;
            }

            if (response.files && response.files.length > 0) {
                const existingFilesMap = new Map<string, ProjectFile>(activeProject.files.map(f => [f.name, f]));
                response.files.forEach(f => existingFilesMap.set(f.name, f));
                const mergedFiles = Array.from(existingFilesMap.values()) as ProjectFile[];
                const projectWithNewHistory = updateProjectHistory(activeProject, mergedFiles);

                const sanitizedHistory = finalChatHistory.map(msg => {
                    if (msg.images) {
                        const { images, ...rest } = msg;
                        return { ...rest, content: msg.content + '\n\n*[Image uploaded]*' };
                    }
                    return msg;
                });

                await updateProject(activeProjectId!, sanitizeForFirebase({
                    files: mergedFiles,
                    chatHistory: sanitizedHistory,
                    previewHistory: projectWithNewHistory.previewHistory
                }));
            } else {
                const sanitizedHistory = finalChatHistory.map(msg => {
                    if (msg.images) {
                        const { images, ...rest } = msg;
                        return { ...rest, content: msg.content + '\n\n*[Image uploaded]*' };
                    }
                    return msg;
                });
                await updateProject(activeProjectId!, sanitizeForFirebase({ chatHistory: sanitizedHistory }));
            }
        } catch (error) {
            import('../services/firebaseService').then(({ logSystemError }) => {
                logSystemError(error, {
                    action: 'generateCodeStream',
                    projectId: activeProjectId,
                    prompt: prompt
                });
            });

            if (error instanceof DOMException && error.name === 'AbortError') {
                const stopMessage: ChatMessage = { role: 'model', content: t('chat.generationStopped') };
                const revertedChatHistory = [...preStreamProjectState.chatHistory, userMessage, stopMessage];
                setProjects(projects.map(p => p.id === activeProjectId ? { ...p, files: preStreamProjectState.files, chatHistory: revertedChatHistory } : p));
                await updateProject(activeProjectId!, sanitizeForFirebase({ files: preStreamProjectState.files, chatHistory: revertedChatHistory }));
            } else {
                const errorMessage: ChatMessage = { role: 'model', content: t('chat.errorMessage') };
                await updateProject(activeProjectId!, sanitizeForFirebase({ chatHistory: [...updatedChatHistory.slice(0, -1), errorMessage] }));
            }
        } finally {
            setIsLoading(false);
            abortControllerRef.current = null;
        }
    };

    const handleCritiqueRequest = async () => {
        if (!activeProject) return;
        setIsLoading(true);
        const userMessage: ChatMessage = { role: 'user', content: t('chat.critiqueRequest') };
        const updatedChatHistory = [...activeProject.chatHistory, userMessage];
        setProjects(projects.map(p => p.id === activeProjectId ? { ...p, chatHistory: updatedChatHistory } : p));

        try {
            const critique = await generateCritique(activeProject.files);
            const modelMessage: ChatMessage = { role: 'model', content: critique };
            await updateProject(activeProjectId!, { chatHistory: [...updatedChatHistory, modelMessage] });
        } catch (error) {
            const errorMessage: ChatMessage = { role: 'model', content: t('chat.critiqueError') };
            await updateProject(activeProjectId!, { chatHistory: [...updatedChatHistory, errorMessage] });
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileContentChange = async (fileName: string, newContent: string) => {
        if (!activeProject) return;
        const newFiles = activeProject.files.map(f => f.name === fileName ? { ...f, content: newContent } : f);
        const projectWithNewHistory = updateProjectHistory(activeProject, newFiles);
        setProjects(projects.map(p => p.id === activeProjectId ? { ...projectWithNewHistory, files: newFiles } : p));
        await updateProject(activeProjectId!, { files: newFiles, previewHistory: projectWithNewHistory.previewHistory });
    };

    const handleCloneProject = async (projectToClone: MarketplaceProject) => {
        if (!user) return;
        const oldPerms = projectToClone.shareData?.permissions as any;
        const newPerms = projectToClone.shareData?.permissions;
        let includeChat = (newPerms?.clonePermission === 'files_and_chat') || (oldPerms?.allowPreview && oldPerms?.allowChat);
        await cloneMarketplaceProject(projectToClone, { includeChat }, t);
    };

    const handleInvitationResponse = async (invitationId: string, accept: boolean) => {
        await respondToInvitation(invitationId, accept);
    };

    const handleMarkNotificationAsRead = async (id: string) => {
        await markNotificationAsRead(id);
    };

    const handleMarkAllNotificationsAsRead = async () => {
        await markAllNotificationsAsRead();
    };

    const handleDownload = async () => {
        if (!activeProject) return;
        const zip = new JSZip();
        activeProject.files.forEach((file: ProjectFile) => zip.file(file.name, file.content));
        saveAs(await zip.generateAsync({ type: 'blob' }), `${activeProject.name.replace(/\s+/g, '_')}.zip`);
    };

    const addConsoleLog = (log: ConsoleLog) => {
        setConsoleLogs(prev => [...prev, log]);
    };

    const clearConsoleLogs = () => {
        setConsoleLogs([]);
    };

    return (
        <ProjectContext.Provider value={{
            projects, activeProjectId, activeProject, setActiveProjectId,
            invitations, notifications, isLoading, isDrawerOpen, setIsDrawerOpen,
            handleNewProject, handleSelectProject, handleDeleteProject, handleRenameProject,
            handleUndo, handleRedo, canUndo, canRedo,
            handleSubmitPrompt, handleStopGeneration, handleCritiqueRequest, handleFileContentChange,
            handleCloneProject, handleInvitationResponse, handleMarkNotificationAsRead, handleMarkAllNotificationsAsRead,
            handleDownload, projectForCollaborationModal, setProjectForCollaborationModal,
            projectForPublishModal, setProjectForPublishModal, isProjectChatOpen, setIsProjectChatOpen,
            publishMode, setPublishMode,

            // New Features
            snapshots,
            handleRestoreSnapshot,
            handleUploadMobilePreview,

            // Console Integration
            consoleLogs,
            addConsoleLog,
            clearConsoleLogs
        }}>
            {children}
        </ProjectContext.Provider>
    );
};

export const useProject = () => {
    const context = useContext(ProjectContext);
    if (context === undefined) {
        throw new Error('useProject must be used within a ProjectProvider');
    }
    return context;
};
