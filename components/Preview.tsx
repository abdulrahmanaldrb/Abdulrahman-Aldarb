// Fix: Changed React import to namespace import to resolve JSX type errors.
import * as React from 'react';
import { ProjectFile } from '../types';

interface PreviewProps {
    files: ProjectFile[];
    currentPath: string | null;
    iframeRef: React.RefObject<HTMLIFrameElement>;
    refreshKey: number;
    isMobile: boolean;
    isVisualTweakerActive: boolean;
}

const Preview: React.FC<PreviewProps> = ({ files, currentPath, iframeRef, refreshKey, isMobile, isVisualTweakerActive }) => {
    // Guard against invalid files prop
    const validFiles = Array.isArray(files) ? files : [];

    // Effect to toggle Inspector Mode in the iframe without reloading
    React.useEffect(() => {
        if (iframeRef.current && iframeRef.current.contentWindow) {
            iframeRef.current.contentWindow.postMessage({
                type: 'setVisualTweakerMode',
                active: isVisualTweakerActive
            }, '*');
        }
    }, [isVisualTweakerActive]);

    const srcDoc = React.useMemo(() => {
        // 1. Find index.html or the selected HTML file
        const htmlFile = validFiles.find(f => f.name === currentPath) || validFiles.find(f => f.name.endsWith('index.html'));

        if (!htmlFile) {
            return '<div style="color: #9ca3af; padding: 1rem; font-family: sans-serif;">No HTML file found. Please select one (e.g., index.html).</div>';
        }

        let htmlContent = htmlFile.content;

        // 2. Prepare the Console Interceptor & Inspector Script
        const consoleInterceptor = `
      <script>
        (function() {
            var originalLog = console.log;
            var originalWarn = console.warn;
            var originalError = console.error;
            var originalInfo = console.info;

            function sendToParent(type, args) {
                try {
                    const message = args.map(arg => {
                        try {
                           return (typeof arg === 'object') ? JSON.stringify(arg) : String(arg);
                        } catch(e) { return String(arg); }
                    }).join(' ');
                    window.parent.postMessage({ type: 'console', level: type, message }, '*');
                } catch(e) {}
            }

            console.log = function() { sendToParent('log', Array.from(arguments)); originalLog.apply(console, arguments); };
            console.warn = function() { sendToParent('warn', Array.from(arguments)); originalWarn.apply(console, arguments); };
            console.error = function() { 
                // For manual console.error logs, we might want to capture them as potential issues too
                sendToParent('error', Array.from(arguments)); 
                originalError.apply(console, arguments); 
            };
            console.info = function() { sendToParent('info', Array.from(arguments)); originalInfo.apply(console, arguments); };

            window.addEventListener('error', function(e) {
                // Send full error details for Auto-Fixer
                const errorDetails = {
                    message: e.message,
                    filename: e.filename,
                    lineno: e.lineno,
                    colno: e.colno,
                    stack: e.error ? e.error.stack : null
                };
                sendToParent('error', [JSON.stringify(errorDetails)]);
            });

            // --- Visual Tweaker Logic ---
            let _inspectorActive = false;
            let _highlightedElement = null;

            window.addEventListener('message', (event) => {
                if (event.data && event.data.type === 'setVisualTweakerMode') {
                    _inspectorActive = event.data.active;
                    if (!_inspectorActive && _highlightedElement) {
                         if (_highlightedElement.style) _highlightedElement.style.outline = '';
                         _highlightedElement = null;
                         document.body.style.cursor = 'default';
                    } else if (_inspectorActive) {
                         document.body.style.cursor = 'crosshair';
                    }
                }
            });

            document.addEventListener('mouseover', (e) => {
                if (!_inspectorActive) return;
                e.preventDefault();
                e.stopPropagation();
                if (_highlightedElement && _highlightedElement.style) _highlightedElement.style.outline = '';
                e.target.style.outline = '2px solid #a855f7'; // Purple highlight
                _highlightedElement = e.target;
            }, true);

            document.addEventListener('click', (e) => {
                if (!_inspectorActive) return;
                e.preventDefault();
                e.stopPropagation();
                
                const el = e.target;
                const tag = el.tagName.toLowerCase();
                const text = el.innerText ? el.innerText.substring(0, 100).replace(/\\n/g, ' ') : '';
                const id = el.id ? '#' + el.id : '';
                const classes = el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : '';
                const identifier = id || classes || tag;

                let color = '';
                let bg = '';
                try {
                    const computed = window.getComputedStyle(el);
                    color = computed.color;
                    bg = computed.backgroundColor;
                } catch(err) {}

                const info = {
                    tagName: tag,
                    identifier: identifier,
                    text: text,
                    styles: { color, backgroundColor: bg }
                };
                
                window.parent.postMessage({ type: 'elementSelected', info }, '*');
            }, true);

             document.addEventListener('click', function(e) {
                if (_inspectorActive) return; 

                let target = e.target;
                while (target && target.tagName !== 'A') {
                    target = target.parentElement;
                }
                if (target && target.href) {
                     const path = target.getAttribute('href');
                     if (path && !path.startsWith('http') && !path.startsWith('#')) {
                         e.preventDefault();
                         window.parent.postMessage({ type: 'navigate', path: path }, '*');
                     }
                }
            });
        })();
      </script>
    `;

        // 3. Inject Console Interceptor ASAP
        if (htmlContent.includes('<head>')) {
            htmlContent = htmlContent.replace('<head>', '<head>' + consoleInterceptor);
        } else {
            htmlContent = consoleInterceptor + htmlContent;
        }

        // 4. Asset Replacement
        files.filter(f => f.name.endsWith('.css')).forEach(cssFile => {
            const fileName = cssFile.name.split('/').pop();
            const cssBlock = `<style>\n/* ${cssFile.name} */\n${cssFile.content}\n</style>`;
            const linkRegex = new RegExp(`<link[^>]*href=["'](.*?${fileName})["'][^>]*>`, 'gi');

            if (linkRegex.test(htmlContent)) {
                htmlContent = htmlContent.replace(linkRegex, cssBlock);
            } else {
                if (cssFile.name.includes('style.css') && htmlContent.includes('</head>')) {
                    htmlContent = htmlContent.replace('</head>', cssBlock + '\n</head>');
                }
            }
        });

        files.filter(f => f.name.endsWith('.js')).forEach(jsFile => {
            const fileName = jsFile.name.split('/').pop();
            const scriptBlock = `<script>\n// ${jsFile.name}\n${jsFile.content}\n</script>`;
            const scriptRegex = new RegExp(`<script[^>]*src=["'](.*?${fileName})["'][^>]*>[\\s\\S]*?<\\/script>`, 'gi');
            if (scriptRegex.test(htmlContent)) {
                htmlContent = htmlContent.replace(scriptRegex, scriptBlock);
            }
        });

        return htmlContent;
    }, [files, currentPath]);

    if (isMobile) {
        return (
            <div className="h-full w-full bg-gray-900 flex items-center justify-center p-4 overflow-auto">
                <div className="w-[375px] h-[667px] bg-white rounded-2xl border-4 border-gray-900 shadow-2xl overflow-hidden flex-shrink-0 my-auto">
                    <iframe
                        key={refreshKey}
                        ref={iframeRef}
                        srcDoc={srcDoc}
                        title="preview"
                        sandbox="allow-scripts"
                        className="w-full h-full border-none"
                    />
                </div>
            </div>
        )
    }

    return (
        <div className="h-full bg-white">
            <iframe
                key={refreshKey}
                ref={iframeRef}
                srcDoc={srcDoc}
                title="preview"
                sandbox="allow-scripts allow-modals allow-same-origin"
                className="w-full h-full border-none"
            />
        </div>
    );
};

export default Preview;
