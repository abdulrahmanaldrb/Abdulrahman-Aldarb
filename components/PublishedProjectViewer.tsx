import React, { useEffect, useState, useRef } from 'react';
import { getProjectBySubdomain } from '../services/firebaseService';
import { Project, ProjectFile } from '../types';
import { LoadingSpinner } from './icons';

interface PublishedProjectViewerProps {
    subdomain: string;
}

const PublishedProjectViewer: React.FC<PublishedProjectViewerProps> = ({ subdomain }) => {
    const [project, setProject] = useState<Project | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const iframeRef = useRef<HTMLIFrameElement>(null);

    useEffect(() => {
        const fetchProject = async () => {
            try {
                const proj = await getProjectBySubdomain(subdomain);
                if (proj) {
                    setProject(proj);
                } else {
                    setError("Project not found.");
                }
            } catch (e) {
                setError("Failed to load project.");
            } finally {
                setLoading(false);
            }
        };
        fetchProject();
    }, [subdomain]);

    useEffect(() => {
        if (project && iframeRef.current) {
            updateIframeContent(project.files);
        }
    }, [project]);

    const updateIframeContent = (files: ProjectFile[]) => {
        const iframe = iframeRef.current;
        if (!iframe) return;

        const doc = iframe.contentDocument;
        if (!doc) return;

        // Determine which file to load based on URL path
        const path = window.location.pathname.substring(1); // remove leading slash
        let htmlFile: ProjectFile | undefined;

        if (!path || path === '') {
            htmlFile = files.find(f => f.name === 'index.html');
        } else {
            htmlFile = files.find(f => f.name === path || f.name === path + '.html');
        }

        // Fallback to index.html if specific file not found (SPA behavior) or show 404?
        // For static sites, usually 404. But let's try to find index.html if strictly root.
        if (!htmlFile && (!path || path === '')) {
            htmlFile = files.find(f => f.name.endsWith('.html'));
        }

        const cssFiles = files.filter(f => f.name.endsWith('.css'));
        const jsFiles = files.filter(f => f.name.endsWith('.js'));

        if (!htmlFile) {
            doc.open();
            doc.write(`
                <div style="font-family: sans-serif; text-align: center; padding: 50px;">
                    <h1>404 - Page Not Found</h1>
                    <p>The file "${path}" does not exist in this project.</p>
                    <a href="/" style="color: blue; text-decoration: underline;">Go Home</a>
                </div>
            `);
            doc.close();
            return;
        }

        let content = htmlFile.content;

        // Inject CSS
        const styles = cssFiles.map(f => `<style>${f.content}</style>`).join('\n');
        if (content.includes('</head>')) {
            content = content.replace('</head>', `${styles}</head>`);
        } else {
            content = `<html><head>${styles}</head><body>${content}</body></html>`;
        }

        // Inject JS and Navigation Handler
        // We need to intercept clicks to support navigation without full reload if possible,
        // OR just let them reload and rely on our new path logic.
        // Let's add a simple script to handle internal links by updating the top URL.
        const navigationScript = `
            <script>
                document.addEventListener('click', (e) => {
                    const link = e.target.closest('a');
                    if (link) {
                        const href = link.getAttribute('href');
                        if (href && !href.startsWith('http') && !href.startsWith('#') && !href.startsWith('mailto:')) {
                            e.preventDefault();
                            window.top.location.href = href;
                        }
                    }
                });
            </script>
        `;

        const scripts = jsFiles.map(f => `<script>${f.content}</script>`).join('\n');
        if (content.includes('</body>')) {
            content = content.replace('</body>', `${scripts}${navigationScript}</body>`);
        } else {
            content += scripts + navigationScript;
        }

        doc.open();
        doc.write(content);
        doc.close();
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen bg-white dark:bg-gray-900">
                <LoadingSpinner className="w-10 h-10 text-blue-600" />
            </div>
        );
    }

    if (error || !project) {
        return (
            <div className="flex flex-col items-center justify-center h-screen bg-white dark:bg-gray-900 text-gray-800 dark:text-white">
                <h1 className="text-4xl font-bold mb-4">404</h1>
                <p className="text-xl">{error || "Site not found"}</p>
            </div>
        );
    }

    return (
        <div className="w-full h-screen bg-white">
            <iframe
                ref={iframeRef}
                className="w-full h-full border-none"
                title={project.name}
                sandbox="allow-scripts allow-modals allow-same-origin"
            />
            {/* Watermark */}
            <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="fixed bottom-4 right-4 z-50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm border border-gray-200 dark:border-gray-700 rounded-full px-4 py-2 shadow-lg flex items-center gap-2 transition-transform hover:scale-105 hover:shadow-xl group"
            >
                <img src="/logo.png" alt="Logo" className="w-5 h-5 object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                <div className="flex flex-col">
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 leading-none uppercase tracking-wider">Built with</span>
                    <span className="text-xs font-bold text-gray-900 dark:text-white leading-none group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">CodeWeaver AI</span>
                </div>
            </a>
        </div>
    );
};

export default PublishedProjectViewer;
