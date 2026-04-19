// Fix: Changed React import to namespace import to resolve JSX type errors.
import * as React from 'react';

interface CodeEditorProps {
  content: string;
  onSave: (newContent: string) => void;
  readOnly?: boolean;
  fileName?: string;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ content, onSave, readOnly = false, fileName }) => {
  const [editedContent, setEditedContent] = React.useState(content);
  const [isEditing, setIsEditing] = React.useState(false);
  const codeRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    setEditedContent(content);
    setIsEditing(false);
  }, [content]);

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEditedContent(e.target.value);
    if (!isEditing) {
      setIsEditing(true);
    }
  };

  const handleSave = () => {
    onSave(editedContent);
    setIsEditing(false);
  };

  const languageFromFile = React.useMemo(() => {
    if (!fileName) return '';
    const ext = fileName.split('.').pop()?.toLowerCase();
    if (ext === 'html' || ext === 'htm') return 'xml';
    if (ext === 'css') return 'css';
    if (ext === 'js' || ext === 'mjs' || ext === 'cjs') return 'javascript';
    if (ext === 'ts' || ext === 'tsx') return 'typescript';
    if (ext === 'json') return 'json';
    if (ext === 'md') return 'markdown';
    return '';
  }, [fileName]);

  const [hlReadyTick, setHlReadyTick] = React.useState(0);
  React.useEffect(() => {
    if ((window as any)?.hljs) return;
    const timer = setTimeout(() => {
      if ((window as any)?.hljs) setHlReadyTick(t => t + 1);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  const highlightedHtml = React.useMemo(() => {
    const hljs = (window as any)?.hljs;
    if (!hljs) return null;
    try {
      if (languageFromFile) {
        return hljs.highlight(editedContent, { language: languageFromFile }).value;
      }
      return hljs.highlightAuto(editedContent).value;
    } catch {
      return null;
    }
  }, [editedContent, languageFromFile, hlReadyTick]);

  // Decide view mode
  const showHighlighted = readOnly || !isEditing;

  // Simple Markdown Parser (Poor Man's Markdown)
  const renderMarkdown = (text: string) => {
    let html = text
      // Headers
      .replace(/^# (.*$)/gim, '<h1 class="text-3xl font-bold mb-4 mt-6 text-blue-400 border-b border-gray-700 pb-2">$1</h1>')
      .replace(/^## (.*$)/gim, '<h2 class="text-2xl font-bold mb-3 mt-5 text-blue-300">$1</h2>')
      .replace(/^### (.*$)/gim, '<h3 class="text-xl font-bold mb-2 mt-4 text-blue-200">$1</h3>')
      // Bold
      .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
      // Italic
      .replace(/\*(.*)\*/gim, '<em>$1</em>')
      // Lists (Unordered)
      .replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc text-gray-300">$1</li>')
      // Lists (Ordered) - Basic support
      .replace(/^\s*\d+\.\s+(.*$)/gim, '<li class="ml-4 list-decimal text-gray-300">$1</li>')
      // Links
      .replace(/\[(.*?)\]\((.*?)\)/gim, '<a href="$2" class="text-blue-400 hover:align-underline" target="_blank">$1</a>')
      // Code Blocks (Basic)
      .replace(/```([\s\S]*?)```/gim, '<pre class="bg-gray-800 p-3 rounded my-2 overflow-x-auto"><code>$1</code></pre>')
      // Inline Code
      .replace(/`([^`]+)`/gim, '<code class="bg-gray-800 px-1 rounded text-pink-400 font-mono text-sm">$1</code>')
      // Line breaks
      .replace(/\n/gim, '<br />');

    // Wrap lists in ul/ol (Approximation)
    // This is a naive implementation; for better results we'd need a real parser, but this suffices for READMEs.

    return html;
  };

  const isMarkdown = languageFromFile === 'markdown';
  // Default to preview mode for markdown files
  const [showPreview, setShowPreview] = React.useState(isMarkdown);

  // Detect direction based on content
  const isArabic = /[\u0600-\u06FF]/.test(editedContent);
  const direction = isArabic ? 'rtl' : 'ltr';
  const textAlign = isArabic ? 'text-right' : 'text-left';

  React.useEffect(() => {
    setShowPreview(isMarkdown);
  }, [fileName, isMarkdown]);

  return (
    <div className="h-full bg-[#1e1e1e] flex flex-col relative">
      <div className={`absolute top-2 ${isArabic ? 'left-4' : 'right-4'} z-20 flex gap-2`}>
        {isMarkdown && (
          <button
            onClick={() => setShowPreview(!showPreview)}
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-1 px-3 rounded text-sm transition-colors"
          >
            {showPreview ? 'Edit Source' : 'Preview'}
          </button>
        )}
        {!readOnly && showHighlighted && !showPreview && (
          <button
            onClick={() => setIsEditing(true)}
            className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-1 px-3 rounded text-sm transition-colors"
          >
            Edit
          </button>
        )}
        {isEditing && !readOnly && !showPreview && (
          <button
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-1 px-3 rounded text-sm transition-colors"
          >
            Save Changes
          </button>
        )}
      </div>

      {showPreview && isMarkdown ? (
        <div
          className={`w-full h-full overflow-auto p-8 bg-[#1e1e1e] text-gray-200 prose prose-invert max-w-none font-sans ${textAlign}`}
          dir={direction}
          dangerouslySetInnerHTML={{ __html: renderMarkdown(editedContent) }}
        />
      ) : showHighlighted && highlightedHtml !== null ? (
        <pre dir="ltr" className="w-full h-full overflow-auto p-4 text-left"><code ref={codeRef} className={`hljs language-${languageFromFile} text-sm`} dangerouslySetInnerHTML={{ __html: highlightedHtml }} /></pre>
      ) : (
        <textarea
          value={editedContent}
          onChange={handleContentChange}
          readOnly={readOnly}
          spellCheck="false"
          dir="ltr"
          className="w-full h-full bg-[#1e1e1e] text-gray-200 p-4 font-mono text-sm leading-relaxed resize-none focus:outline-none text-left"
          style={{
            fontFamily: '"Fira Code", "Dank Mono", monospace',
            lineHeight: '1.5rem',
            fontSize: '14px',
          }}
        />
      )}
    </div>
  );
};

export default CodeEditor;