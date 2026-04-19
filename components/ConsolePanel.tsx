import React, { useEffect, useRef } from 'react';
import { XMarkIcon, TrashIcon } from './icons';

export interface ConsoleLog {
    type: 'log' | 'warn' | 'error' | 'info';
    message: string;
    timestamp: number;
}

interface ConsolePanelProps {
    logs: ConsoleLog[];
    onClear: () => void;
    onClose: () => void;
    isOpen: boolean;
}

const ConsolePanel: React.FC<ConsolePanelProps & { onFixRequest?: (error: string) => void }> = ({ logs, onClear, onClose, isOpen, onFixRequest }) => {
    const bottomRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom on new logs
    useEffect(() => {
        if (isOpen && bottomRef.current) {
            bottomRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [logs, isOpen]);

    if (!isOpen) return null;

    return (
        <div className="flex flex-col h-full bg-[#1e1e1e] border-t border-gray-700 font-mono text-sm">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2 bg-[#252526] border-b border-gray-700 select-none">
                <div className="flex items-center gap-2">
                    <span className="text-gray-300 font-semibold">Console</span>
                    <span className="bg-gray-700 text-gray-400 text-xs px-1.5 py-0.5 rounded-full">{logs.length}</span>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={onClear}
                        className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                        title="Clear Console"
                    >
                        <TrashIcon className="w-4 h-4" />
                    </button>
                    <button
                        onClick={onClose}
                        className="p-1 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                        title="Close Console"
                    >
                        <XMarkIcon className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Logs Area */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {logs.length === 0 ? (
                    <div className="text-gray-500 italic p-2">No logs to display...</div>
                ) : (
                    logs.map((log, index) => {
                        let displayMessage = log.message;
                        let fixPayload = log.message;

                        // Try to parse JSON error details for better display
                        try {
                            if (typeof log.message === 'string' && log.message.trim().startsWith('{')) {
                                const parsed = JSON.parse(log.message);
                                if (parsed.message && parsed.filename) {
                                    // Clean up filename (e.g. "about:srcdoc")
                                    const filename = parsed.filename === 'about:srcdoc' ? 'Preview' : parsed.filename;
                                    displayMessage = `${parsed.message}\n    at ${filename}:${parsed.lineno}:${parsed.colno}`;
                                }
                            }
                        } catch (e) {
                            // If parse fails, just show original message
                        }

                        return (
                            <div
                                key={index}
                                className={`flex items-start gap-2 p-1 rounded hover:bg-white/5 ${log.type === 'error' ? 'text-red-400 bg-red-900/10 border-l-2 border-red-500' :
                                    log.type === 'warn' ? 'text-yellow-400 bg-yellow-900/10 border-l-2 border-yellow-500' :
                                        'text-gray-300 border-l-2 border-transparent'
                                    }`}
                            >
                                <span className="text-gray-500 text-xs mt-0.5 select-none shrink-0">
                                    {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                </span>
                                <span className="break-all whitespace-pre-wrap flex-grow font-mono text-xs">{displayMessage}</span>
                                {log.type === 'error' && onFixRequest && (
                                    <button
                                        onClick={() => onFixRequest(fixPayload)}
                                        className="px-2 py-0.5 text-xs bg-purple-600 hover:bg-purple-500 text-white rounded flex items-center gap-1 transition-colors shrink-0"
                                        title="Auto Fix with AI"
                                    >
                                        <span>✨ Fix</span>
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}
                <div ref={bottomRef} />
            </div>
        </div>
    );
};

export default ConsolePanel;
