// components/ChatPanel.tsx

import * as React from 'react';
import { ChatMessage } from '../types';
import { SendIcon, LoadingSpinner, FolderIcon, LogOutIcon, StopIcon, PhotoIcon, XMarkIcon, SparklesIcon, MicrophoneIcon } from './icons';
import MarkdownRenderer from './MarkdownRenderer';
import InteractiveCodeBlock from './InteractiveCodeBlock';
import { useApp } from '../context/AppContext';

// Local Icons to avoid import errors if not in icons.tsx
const CopyIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5" />
  </svg>
);

const PencilIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
  </svg>
);

const ArrowPathIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
  </svg>
);

const MessageActions: React.FC<{
  content: string;
  onCopy: () => void;
  onEdit: () => void;
  onResend: () => void;
  isLoading: boolean;
}> = ({ onCopy, onEdit, onResend, isLoading }) => (
  <div className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity justify-end bg-black/5 dark:bg-white/10 p-1 rounded-lg backdrop-blur-sm w-fit ml-auto">
    <button onClick={onCopy} className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/10 rounded-md transition-colors" title="Copy">
      <CopyIcon className="w-3.5 h-3.5" />
    </button>
    <button onClick={onEdit} className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/10 rounded-md transition-colors" title="Edit">
      <PencilIcon className="w-3.5 h-3.5" />
    </button>
    <button onClick={onResend} disabled={isLoading} className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/10 rounded-md transition-colors disabled:opacity-50" title="Resend">
      <ArrowPathIcon className="w-3.5 h-3.5" />
    </button>
  </div>
);

interface ChatPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onSubmit: (prompt: string, images?: string[]) => void;
  onSuggestionClick: (suggestion: string) => void;
  onFileSelect: (fileName: string) => void;
  activeProjectName: string;
  onOpenDrawerRequest: () => void;
  onLogout: () => void;
  userEmail: string | null;
  isChatDisabled: boolean;
  onCritiqueRequest: () => void;
  onStopGeneration: () => void;
}

const AGENT_AVATARS: { [key: string]: string } = {
  '[Zaki]': '/images/team/Zaki.png',
  '[Mufakkir]': '/images/team/Mufakkir.png',
  '[Abqareeno]': '/images/team/Abqareeno.png',
  '[Bannaa]': '/images/team/Bannaa.png',
  '[Munaqqih]': '/images/team/Munaqqih.png',
};

const AgentMessageRenderer: React.FC<{ content: string }> = ({ content }) => {
  const cleanContent = content
    .replace(/```(?:json)?\s*\{\s*"files":[\s\S]*$/i, '')
    .replace(/\{\s*"files":\s*\[[\s\S]*$/i, '')
    .replace(/"files"\s*:\s*\[[\s\S]*$/i, '')
    .replace(/,\s*$/g, '').trim();

  const agentRegex = /(?:\*\*\[|\[|\*\*)?(Zaki|Mufakkir|Abqareeno|Bannaa|Munaqqih)(?:\]\*\*|\]|\*\*)?\s*:?\s*([\s\S]*?)(?=(?:\*\*\[|\[|\*\*)?(?:Zaki|Mufakkir|Abqareeno|Bannaa|Munaqqih)(?:\]\*\*|\]|\*\*)?|$)/g;
  const matches = Array.from(cleanContent.matchAll(agentRegex));

  if (matches.length === 0) {
    return <MarkdownRenderer content={content} />;
  }

  return (
    <div className="space-y-6 py-2">
      {matches.map((match, index) => {
        const agentName = match[1];
        const agentTag = `[${agentName}]`;
        const message = (match[2] || '').trim();
        const avatar = AGENT_AVATARS[agentTag];
        const roleTitle = agentName === 'Zaki' ? 'CEO' : agentName === 'Mufakkir' ? 'CPO' : agentName === 'Abqareeno' ? 'CTO' : agentName === 'Bannaa' ? 'Programmer' : 'QA';

        return (
          <div key={index} className="flex items-start gap-4 animate-fade-in" style={{ animationDelay: `${index * 100}ms` }}>
            <div className="flex-shrink-0 mt-1 group relative">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full opacity-75 group-hover:opacity-100 transition duration-200 blur-[2px]"></div>
              <img src={avatar} alt={agentName} className="relative w-12 h-12 rounded-full object-cover border-2 border-white dark:border-gray-800 shadow-sm bg-white" onError={(e) => { (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${agentName}&background=random&color=fff&size=128`; }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-sm font-bold text-gray-900 dark:text-white bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">{agentName}</span>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 uppercase tracking-wider">{roleTitle}</span>
              </div>
              <div className="glass-panel bg-white/50 dark:bg-gray-800/50 p-4 text-gray-800 dark:text-gray-200 shadow-sm">
                <MarkdownRenderer content={message} />
              </div>
            </div>
          </div>
        );
      })}
      {(() => {
        const lastMatch = matches[matches.length - 1] as RegExpMatchArray;
        const lastIndex = lastMatch.index! + lastMatch[0].length;
        const remaining = content.slice(lastIndex).trim();
        if (remaining) return <div className="mt-4 pl-16 animate-fade-in"><div className="bg-gray-50/80 dark:bg-gray-900/50 rounded-lg p-4 border border-gray-200/50 dark:border-gray-700/50"><MarkdownRenderer content={remaining} /></div></div>;
        return null;
      })()}
    </div>
  );
};

const ChatPanel: React.FC<ChatPanelProps> = ({ messages, isLoading, onSubmit, onSuggestionClick, onFileSelect, activeProjectName, onOpenDrawerRequest, onLogout, userEmail, isChatDisabled, onCritiqueRequest, onStopGeneration }) => {
  const { t, language } = useApp();
  const [prompt, setPrompt] = React.useState('');
  const [selectedImages, setSelectedImages] = React.useState<string[]>([]);
  const [isListening, setIsListening] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const isAtBottomRef = React.useRef(true);
  const prevMessagesLengthRef = React.useRef(messages.length);

  // Voice Input Logic
  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert(language === 'ar' ? "متصفحك لا يدعم خاصية الصوت." : "Browser doesn't support speech recognition.");
      return;
    }

    if (isListening) return; // Already started

    setIsListening(true);
    // @ts-ignore
    const recognition = new window.webkitSpeechRecognition();
    recognition.lang = language === 'ar' ? 'ar-SA' : 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setPrompt(prev => prev ? prev + ' ' + transcript : transcript);
      setIsListening(false);
      textareaRef.current?.focus();
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
      isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 100;
    }
  };

  React.useEffect(() => {
    if (messages.length > prevMessagesLengthRef.current && isAtBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages.length]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) { alert(t('common.fileTooLarge') || "File too large (max 5MB)"); return; }
      try {
        const compressedBase64 = await compressImage(file);
        setSelectedImages(prev => [...prev, compressedBase64]);
      } catch (error) { console.error("Image compression failed:", error); alert("Failed to process image."); }
    }
  };

  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800; const MAX_HEIGHT = 800; let width = img.width; let height = img.height;
          if (width > height) { if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } } else { if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; } }
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = (error) => reject(error);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const removeImage = (index: number) => setSelectedImages(prev => prev.filter((_, i) => i !== index));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((prompt.trim() || selectedImages.length > 0) && !isLoading) {
      onSubmit(prompt, selectedImages);
      setPrompt('');
      setSelectedImages([]);
      isAtBottomRef.current = true;
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  };

  const handleEditMessage = (text: string) => { setPrompt(text); fileInputRef.current?.focus(); };
  const handleCopyMessage = (text: string) => { navigator.clipboard.writeText(text); };

  return (
    <div className="flex flex-col h-full bg-gray-50/50 dark:bg-gray-900/50 backdrop-blur-sm">
      <div className="flex items-center justify-between p-4 border-b border-gray-200/50 dark:border-gray-700/50 bg-white/50 dark:bg-gray-800/50 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <button onClick={onOpenDrawerRequest} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-all duration-200" title={t('common.projects') || "Projects"}> <FolderIcon className="w-5 h-5" /> </button>
          <div className="flex flex-col"> <h2 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2"> {activeProjectName} </h2> {userEmail && (<span className="text-xs text-gray-500 dark:text-gray-400 font-medium"> {userEmail} </span>)} </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onLogout} className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all duration-200" title={t('common.logout') || "Logout"}> <LogOutIcon className="w-5 h-5" /> </button>
        </div>
      </div>

      <div ref={scrollContainerRef} onScroll={handleScroll} className="flex-1 p-4 overflow-y-auto scroll-smooth">
        <div className="space-y-8 pb-4">
          {messages.map((msg, index) => {
            if (msg.role === 'system') return null;
            const suggestionsBlockRegex = /\n### (?:Suggestions|اقتراحات)[\s\S]*?(?=\n###|\*For custom development|\*للتطوير المخصص|$)/;
            const contentWithoutSuggestions = msg.content.split(suggestionsBlockRegex).join('').trim();
            const isUser = msg.role === 'user';
            const bubbleClasses = isUser ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-2xl rounded-br-none shadow-lg shadow-blue-500/20' : 'glass-panel bg-white/80 dark:bg-gray-800/80 text-gray-800 dark:text-gray-200 rounded-2xl rounded-bl-none shadow-sm';

            return (
              <div key={index} className={`flex items-start gap-4 ${isUser ? 'justify-end' : ''} animate-slide-up group`}>
                <div className={`max-w-2xl w-full group relative`}>
                  <div className={`p-4 ${bubbleClasses} transition-all duration-300 hover:shadow-md`}>
                    {msg.images && msg.images.length > 0 && (
                      <div className="mb-3 flex flex-wrap gap-2">
                        {msg.images.map((img, i) => (<img key={i} src={img} alt="User upload" className="max-w-full h-auto max-h-64 rounded-lg border border-gray-200 dark:border-gray-700" />))}
                      </div>
                    )}
                    {msg.role === 'model' ? <AgentMessageRenderer content={contentWithoutSuggestions} /> : <MarkdownRenderer content={contentWithoutSuggestions} />}
                    {msg.attachedFiles && msg.attachedFiles.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-gray-200 dark:border-gray-700 pt-4">
                        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2"> Generated Files </div>
                        {msg.attachedFiles.map((file, i) => (<InteractiveCodeBlock key={i} file={file} onOpenFile={onFileSelect} />))}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="absolute -bottom-8 right-0 pr-2">
                      <MessageActions
                        content={contentWithoutSuggestions}
                        onCopy={() => handleCopyMessage(contentWithoutSuggestions)}
                        onEdit={() => handleEditMessage(contentWithoutSuggestions)}
                        onResend={() => !isLoading && onSubmit(contentWithoutSuggestions, [])}
                        isLoading={isLoading}
                      />
                    </div>
                  )}

                  {/* Suggestions Display (Ensuring they appear after content) */}
                  {(() => {
                    const suggestionsMatch = msg.content.match(suggestionsBlockRegex);
                    if (suggestionsMatch && !isUser) {
                      return (
                        <div className="mt-4 ml-4 bg-blue-50/50 dark:bg-blue-900/10 border-l-4 border-blue-400 p-3 rounded-r-lg">
                          <div className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-1 flex items-center gap-2">
                            <SparklesIcon className="w-4 h-4" />
                            <span>Suggestions</span>
                          </div>
                          <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                            <MarkdownRenderer content={suggestionsMatch[0].replace(/### (?:Suggestions|اقتراحات)/, '').trim()} />
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}

                </div>
              </div>
            )
          })}
          {isLoading && (
            <div className="flex items-start gap-4 animate-fade-in">
              <div className="glass-panel p-4 rounded-2xl rounded-bl-none flex items-center gap-3">
                <LoadingSpinner className="w-5 h-5 text-blue-600" />
                <span className="text-gray-500 text-sm animate-pulse">Thinking...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="p-4 bg-gradient-to-t from-white via-white to-transparent dark:from-gray-900 dark:via-gray-900 pb-6">
        {selectedImages.length > 0 && (
          <div className="flex gap-2 mb-2 overflow-x-auto p-2">
            {selectedImages.map((img, i) => (
              <div key={i} className="relative group">
                <img src={img} alt="Preview" className="h-16 w-16 object-cover rounded-lg border border-gray-200 dark:border-gray-700" />
                <button type="button" onClick={() => removeImage(i)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"> <XMarkIcon className="w-3 h-3" /> </button>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={handleSubmit} className="relative max-w-4xl mx-auto">
          <div className="relative glass rounded-2xl bg-white/80 dark:bg-gray-800/80 shadow-xl backdrop-blur-xl transition-all focus-within:ring-2 focus-within:ring-blue-500/50 focus-within:bg-white dark:focus-within:bg-gray-800">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (!isLoading) handleSubmit(e);
                }
              }}
              placeholder={isChatDisabled ? t('chat.placeholderDisabled') : t('chat.placeholder')}
              className="w-full bg-transparent text-gray-800 dark:text-gray-200 rounded-2xl p-4 pr-24 pl-12 focus:outline-none resize-none placeholder-gray-400 dark:placeholder-gray-500"
              rows={2}
              disabled={isChatDisabled}
            />
            <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                type="button"
                onClick={handleVoiceInput}
                disabled={isLoading || isChatDisabled}
                className={`p-2 transition-colors ${isListening ? 'text-red-600 animate-pulse' : 'text-gray-400 hover:text-blue-500'}`}
                title="Voice Input"
              >
                <MicrophoneIcon className="w-6 h-6" />
              </button>
              <input type="file" ref={fileInputRef} onChange={handleImageSelect} accept="image/*" className="hidden" />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isLoading || isChatDisabled} className="p-2 text-gray-400 hover:text-blue-500 transition-colors" title="Upload Image"> <PhotoIcon className="w-6 h-6" /> </button>
            </div>

            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {isLoading ? (
                <button type="button" onClick={onStopGeneration} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors" title={t('chat.stop') || "Stop generation"}> <StopIcon className="w-6 h-6 animate-pulse" /> </button>
              ) : (
                <button type="submit" disabled={(!prompt.trim() && selectedImages.length === 0) || isChatDisabled} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed" title={t('chat.send') || "Send message"}> <SendIcon className="w-6 h-6" /> </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChatPanel;