import React, { useState } from 'react';
import { MarketplaceProject, SharePermissions } from '../types';
import { updateMarketplaceProject } from '../services/firebaseService';
import { XMarkIcon, CheckBadgeIcon } from './icons';
import { useApp } from '../context/AppContext';
import { PROJECT_CATEGORIES } from '../constants';

interface EditProjectModalProps {
    isOpen: boolean;
    onClose: () => void;
    project: MarketplaceProject;
    onUpdate: () => void;
    showToast: (msg: string) => void;
}

const EditProjectModal: React.FC<EditProjectModalProps> = ({ isOpen, onClose, project, onUpdate, showToast }) => {
    const { t } = useApp();

    const [name, setName] = useState(project.name);
    const [category, setCategory] = useState(project.shareData?.category || 'Website');
    const [description, setDescription] = useState(project.shareData?.description || '');
    const [coverImage, setCoverImage] = useState(project.shareData?.coverImage || '');
    const [allowDownload, setAllowDownload] = useState(project.shareData?.permissions.allowDownload ?? true);
    const [clonePermission, setClonePermission] = useState<SharePermissions['clonePermission']>(project.shareData?.permissions.clonePermission || 'files_only');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleSubmit = async () => {
        if (!name.trim()) {
            setError(t('publish.nameRequired') || "Project name is required.");
            return;
        }
        if (!description.trim()) {
            setError(t('publish.descRequired') || "Description is required.");
            return;
        }
        setIsSubmitting(true);
        setError(null);
        try {
            await updateMarketplaceProject(project.id, {
                name,
                shareData: {
                    ...project.shareData!,
                    category,
                    description,
                    coverImage: coverImage || undefined,
                    permissions: { allowDownload, clonePermission }
                },
                // Update denormalized fields as well
                coverImage: coverImage || undefined,
            });
            showToast(t('common.saved') || "Changes saved successfully!");
            onUpdate();
            onClose();
        } catch (e: any) {
            console.error(e);
            setError(t('common.error') || "An error occurred.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-200 dark:border-gray-700 flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-900/50">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                        {t('marketplace.editProject') || "Edit Project"}
                    </h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                        <XMarkIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            {t('publish.projectName') || "Project Name"}
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            {t('publish.categoryLabel') || "Category"}
                        </label>
                        <select
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                        >
                            {PROJECT_CATEGORIES.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            {t('publish.descriptionLabel') || "Description"}
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={t('publish.descriptionPlaceholder') || "Describe your project..."}
                            rows={4}
                            className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                        />
                    </div>

                    {/* Permissions Section */}
                    <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-gray-700">
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                            {t('publish.permissionsTitle') || "Permissions"}
                        </h4>

                        <div className="flex items-center justify-between">
                            <label className="text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={allowDownload}
                                    onChange={(e) => setAllowDownload(e.target.checked)}
                                    className="rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                />
                                {t('publish.allowDownload') || "Allow Download"}
                            </label>
                            <span className="text-xs text-gray-500">
                                {allowDownload ? t('publish.downloadEnabled') || "Users can download source code" : t('publish.downloadDisabled') || "Download disabled"}
                            </span>
                        </div>

                        <div>
                            <label className="block text-sm text-gray-700 dark:text-gray-300 mb-1">
                                {t('publish.clonePermission') || "Cloning Permission"}
                            </label>
                            <select
                                value={clonePermission}
                                onChange={(e) => setClonePermission(e.target.value as any)}
                                className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                            >
                                <option value="none">{t('publish.cloneNone') || "No Cloning"}</option>
                                <option value="files_only">{t('publish.cloneFilesOnly') || "Files Only (No Chat)"}</option>
                                <option value="files_and_chat">{t('publish.cloneFilesAndChat') || "Files & Chat History"}</option>
                            </select>
                        </div>
                    </div>

                    {error && <p className="text-sm text-red-500">{error}</p>}

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            {t('publish.coverImageLabel') || "Cover Image (Optional)"}
                        </label>
                        <div className="flex items-center gap-3">
                            <input
                                type="file"
                                accept="image/*"
                                onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                        const { IK_PRIVATE_KEY } = await import('../constants');
                                        const ikPrivateKey = localStorage.getItem('IK_PRIVATE_KEY') || IK_PRIVATE_KEY;

                                        if (!ikPrivateKey) {
                                            setError("Please configure ImageKit settings in your Profile first.");
                                            return;
                                        }
                                        try {
                                            setError(null);
                                            const { uploadImageToImageKit } = await import('../services/imageKitService');
                                            const result = await uploadImageToImageKit(file, undefined, '/project_covers');
                                            setCoverImage(result.url);
                                        } catch (err: any) {
                                            console.error("Cover upload failed:", err);
                                            setError("Failed to upload cover image: " + err.message);
                                        }
                                    }
                                }}
                                className="w-full text-sm text-gray-500 dark:text-gray-400
                                    file:mr-4 file:py-2 file:px-4
                                    file:rounded-full file:border-0
                                    file:text-sm file:font-semibold
                                    file:bg-purple-50 file:text-purple-700
                                    hover:file:bg-purple-100
                                    dark:file:bg-purple-900/20 dark:file:text-purple-400"
                            />
                        </div>
                        {coverImage && (
                            <img src={coverImage} alt="Cover" className="mt-2 w-full h-32 object-cover rounded-lg border border-gray-200 dark:border-gray-700" />
                        )}
                    </div>

                    <div className="mt-8 flex gap-3">
                        <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors">
                            {t('common.cancel')}
                        </button>
                        <button
                            onClick={handleSubmit}
                            disabled={isSubmitting}
                            className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? t('common.saving') || "Saving..." : (t('common.save') || "Save Changes")}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EditProjectModal;
