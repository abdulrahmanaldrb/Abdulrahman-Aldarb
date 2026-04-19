import * as React from 'react';
import { ProjectFile } from '../types';
import { FileIcon, HtmlIcon, CssIcon, JsIcon, FolderIcon, ChevronRightIcon, ChevronDownIcon, PlusIcon, TrashIcon } from './icons';

interface FileExplorerProps {
  files: ProjectFile[];
  selectedFile: string | null;
  onSelectFile: (fileName: string) => void;
  onCreateFile?: (fileName: string) => void;
  onDeleteFile?: (fileName: string) => void;
  readOnly?: boolean;
}

const FileTypeIcon = ({ language }: { language: string }) => {
  switch (language) {
    case 'html':
      return <HtmlIcon className="w-5 h-5 mr-2 flex-shrink-0 text-red-400" />;
    case 'css':
      return <CssIcon className="w-5 h-5 mr-2 flex-shrink-0 text-blue-400" />;
    case 'javascript':
      return <JsIcon className="w-5 h-5 mr-2 flex-shrink-0 text-yellow-400" />;
    default:
      return <FileIcon className="w-5 h-5 mr-2 flex-shrink-0 text-gray-400 dark:text-gray-500" />;
  }
};

// --- Tree data structure and builder ---
interface TreeNode {
  name: string;
  path: string;
  children?: TreeNode[];
  file?: ProjectFile;
}

const buildFileTree = (files: ProjectFile[]): TreeNode[] => {
  const fileTreeRoot: TreeNode = { name: 'root', path: '', children: [] };
  const nodes: { [path: string]: TreeNode } = { '': fileTreeRoot };

  files.forEach(file => {
    const parts = file.name.split('/');
    parts.forEach((part, index) => {
      const path = parts.slice(0, index + 1).join('/');
      if (!nodes[path]) {
        const parentPath = parts.slice(0, index).join('/');
        const parentNode = nodes[parentPath];
        const newNode: TreeNode = { name: part, path, children: [] };
        if (index === parts.length - 1) { // It's a file
          newNode.file = file;
          delete newNode.children;
        }
        nodes[path] = newNode;
        if (parentNode) {
          if (!parentNode.children) parentNode.children = [];
          parentNode.children.push(newNode);
        }
      }
    });
  });

  const sortNodes = (nodes: TreeNode[] | undefined): TreeNode[] | undefined => {
    if (!nodes) return undefined;
    return nodes.sort((a, b) => {
      // Sort folders before files
      if (!!a.file !== !!b.file) {
        return a.file ? 1 : -1;
      }
      // Then sort alphabetically
      return a.name.localeCompare(b.name);
    });
  };

  Object.values(nodes).forEach(node => {
    node.children = sortNodes(node.children);
  });

  return fileTreeRoot.children || [];
};


// --- Recursive Tree Rendering Component ---
const TreeNodeComponent: React.FC<{
  node: TreeNode;
  onSelectFile: (fileName: string) => void;
  selectedFile: string | null;
  level: number;
  expandedFolders: Record<string, boolean>;
  toggleFolder: (path: string) => void;
  onDeleteFile?: (fileName: string) => void;
  readOnly?: boolean;
}> = ({ node, onSelectFile, selectedFile, level, expandedFolders, toggleFolder, onDeleteFile, readOnly }) => {
  const isFolder = !!node.children;
  const isExpanded = expandedFolders[node.path] ?? true;

  // Tree indentation calculation
  const paddingLeft = `${level * 12 + 12}px`;

  if (isFolder) {
    return (
      <li className="relative">
        <button
          onClick={() => toggleFolder(node.path)}
          className="w-full text-left py-1.5 rounded-md transition-colors text-sm flex items-center text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 relative z-10"
          style={{ paddingLeft }}
        >
          {isExpanded ? <ChevronDownIcon className="w-4 h-4 mr-1 flex-shrink-0 text-gray-400" /> : <ChevronRightIcon className="w-4 h-4 mr-1 flex-shrink-0 text-gray-400" />}
          <FolderIcon className="w-5 h-5 mr-2 flex-shrink-0 text-yellow-500" />
          <span className="truncate font-medium">{node.name}</span>
        </button>
        {isExpanded && (
          <div className="relative">
            {/* Vertical Guide Line */}
            <div
              className="absolute left-0 top-0 bottom-0 w-px bg-gray-300 dark:bg-gray-700"
              style={{ left: `${(level + 1) * 12 + 7}px` }} // Align with chevron center roughly
            />
            <ul className="relative">
              {node.children!.map(child => (
                <TreeNodeComponent
                  key={child.path}
                  node={child}
                  onSelectFile={onSelectFile}
                  selectedFile={selectedFile}
                  level={level + 1}
                  expandedFolders={expandedFolders}
                  toggleFolder={toggleFolder}
                  onDeleteFile={onDeleteFile}
                  readOnly={readOnly}
                />
              ))}
            </ul>
          </div>
        )}
      </li>
    );
  }

  // It's a file
  return (
    <li className="group relative">
      <button
        onClick={() => onSelectFile(node.file!.name)}
        className={`w-full text-left py-1.5 rounded-md transition-colors text-sm flex items-center pr-8 relative z-10 ${selectedFile === node.file!.name
          ? 'bg-blue-600/20 text-blue-800 dark:text-blue-300 dark:bg-blue-600/30'
          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        style={{ paddingLeft }}
      >
        <span className="w-4 h-4 mr-1 flex-shrink-0"></span> {/* Spacer for alignment with chevron */}
        <FileTypeIcon language={node.file!.language} />
        <span className="truncate">{node.name}</span>
      </button>
      {!readOnly && onDeleteFile && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDeleteFile(node.file!.name);
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity z-20"
          title="Delete file"
        >
          <TrashIcon className="w-4 h-4" />
        </button>
      )}
    </li>
  );
};

const FileExplorer: React.FC<FileExplorerProps> = ({ files, selectedFile, onSelectFile, onCreateFile, onDeleteFile, readOnly }) => {
  const fileTree = React.useMemo(() => buildFileTree(files), [files]);
  const [expandedFolders, setExpandedFolders] = React.useState<Record<string, boolean>>({});
  const [isCreating, setIsCreating] = React.useState(false);
  const [newFileName, setNewFileName] = React.useState('');

  const toggleFolder = (path: string) => {
    setExpandedFolders(prev => ({ ...prev, [path]: !(prev[path] ?? true) }));
  };

  // Pre-expand all folders on initial load
  React.useEffect(() => {
    const defaultExpanded: Record<string, boolean> = {};
    const expandAll = (nodes: TreeNode[]) => {
      nodes.forEach(node => {
        if (node.children) {
          defaultExpanded[node.path] = true;
          expandAll(node.children);
        }
      });
    };
    expandAll(fileTree);
    setExpandedFolders(defaultExpanded);
  }, [files]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFileName && onCreateFile) {
      onCreateFile(newFileName);
      setNewFileName('');
      setIsCreating(false);
    }
  };

  return (
    <div className="bg-[#f3f4f6] dark:bg-[#111827] h-full overflow-y-auto flex flex-col border-r border-gray-200 dark:border-gray-800">
      <div className="flex items-center justify-between p-3 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#0f172a]">
        <h2 className="text-xs font-bold text-gray-500 dark:text-gray-400 tracking-widest uppercase">Explorer</h2>
        {!readOnly && onCreateFile && (
          <button
            onClick={() => setIsCreating(true)}
            className="p-1.5 text-gray-500 hover:text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-md transition-all"
            title="New File"
          >
            <PlusIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 p-2">
        {isCreating && (
          <form onSubmit={handleCreateSubmit} className="mb-2 px-1">
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="filename.ext"
              className="w-full px-2 py-1.5 text-sm rounded-md border border-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none shadow-sm"
              autoFocus
              onBlur={() => !newFileName && setIsCreating(false)}
            />
          </form>
        )}

        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-gray-400 dark:text-gray-600">
            <FolderIcon className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-xs">No files yet.</p>
          </div>
        ) : (
          <ul className="flex-1">
            {fileTree.map(node => (
              <TreeNodeComponent
                key={node.path}
                node={node}
                onSelectFile={onSelectFile}
                selectedFile={selectedFile}
                level={0}
                expandedFolders={expandedFolders}
                toggleFolder={toggleFolder}
                onDeleteFile={onDeleteFile}
                readOnly={readOnly}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default FileExplorer;