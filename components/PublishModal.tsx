// components/PublishModal.tsx
import React, { useState } from 'react';
import { Project, SharePermissions } from '../types';
import { checkSubdomainAvailability, publishProjectSubdomain, submitProjectForReview } from '../services/firebaseService';
import { XMarkIcon, GlobeAltIcon, CheckBadgeIcon, StoreIcon, LockClosedIcon, LockOpenIcon } from './icons';
import { useApp } from '../context/AppContext';
import { PROJECT_CATEGORIES } from '../constants';

interface PublishModalProps {
    isOpen: boolean;
    onClose: () => void;
    project: Project;
    showToast: (msg: string) => void;
    initialTab?: 'web' | 'marketplace';
}

const PublishModal: React.FC<PublishModalProps> = ({ isOpen, onClose, project, showToast, initialTab = 'web' }) => {
    const { t } = useApp();
    const [activeTab, setActiveTab] = useState<'web' | 'marketplace'>(initialTab);

    // Web Hosting State
    const [subdomain, setSubdomain] = useState(project.subdomain || '');
    const [isChecking, setIsChecking] = useState(false);
    const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
    const [isPublishingWeb, setIsPublishingWeb] = useState(false);
    const [webError, setWebError] = useState<string | null>(null);
    const [isWebSuccess, setIsWebSuccess] = useState(false);

    // Marketplace State
    const [category, setCategory] = useState(project.shareData?.category || 'Website');
    const [description, setDescription] = useState(project.shareData?.description || '');
    const [coverImage, setCoverImage] = useState(project.shareData?.coverImage || '');
    const [allowDownload, setAllowDownload] = useState(project.shareData?.permissions.allowDownload ?? true);
    const [clonePermission, setClonePermission] = useState<SharePermissions['clonePermission']>(project.shareData?.permissions.clonePermission || 'files_only');
    const [isSubmittingMarketplace, setIsSubmittingMarketplace] = useState(false);
    const [marketplaceError, setMarketplaceError] = useState<string | null>(null);

    if (!isOpen) return null;

    // --- Web Hosting Handlers ---
    const handleCheckAvailability = async () => {
        if (!subdomain.trim()) return;
        const regex = /^[a-z0-9-]+$/;
        if (!regex.test(subdomain)) {
            setWebError(t('publish.invalidFormat'));
            setIsAvailable(false);
            return;
        }

        setIsChecking(true);
        setWebError(null);
        const available = await checkSubdomainAvailability(subdomain);
        setIsAvailable(available);
        setIsChecking(false);
        if (!available) {
            setWebError(t('publish.unavailable'));
        }
    };

    const handlePublishWeb = async () => {
        if (!isAvailable) return;
        setIsPublishingWeb(true);
        try {
            await publishProjectSubdomain(project.id, subdomain);
            setIsWebSuccess(true);
        } catch (e) {
            console.error(e);
            setWebError(t('common.error'));
            setIsPublishingWeb(false);
        }
    };

    const currentDomain = window.location.host.replace('www.', '');
    const protocol = window.location.protocol;
    const fullUrl = `${protocol}//${currentDomain}?subdomain=${subdomain}`;

    const handleCopyLink = () => {
        navigator.clipboard.writeText(fullUrl);
        showToast(t('common.copied'));
    };

    // --- Marketplace Handlers ---
    const handleSubmitMarketplace = async () => {
        if (!description.trim()) {
            setMarketplaceError(t('publish.descRequired') || "Description is required.");
            return;
        }
        setIsSubmittingMarketplace(true);
        setMarketplaceError(null);
        try {
            await submitProjectForReview(project, {
                permissions: { allowDownload, clonePermission },
                category,
                description,
                coverImage: coverImage || undefined
            });
            showToast(t('publish.submittedSuccess') || "Submitted to marketplace successfully!");
            onClose();
        } catch (e: any) {
            console.error(e);
            if (e.message.includes("already submitted")) {
                setMarketplaceError(t('publish.alreadySubmitted') || "You have already submitted this project.");
            } else {
                setMarketplaceError(t('common.error') || "An error occurred.");
            }
        } finally {
            setIsSubmittingMarketplace(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose}></div>
            <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-gray-200 dark:border-gray-700 flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-900/50">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                        {activeTab === 'web'
                            ? (t('publish.titleWeb') || "Publish to Web")
                            : (t('publish.titleMarketplace') || "Submit to Marketplace")}
                    </h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                        <XMarkIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto">
                    {activeTab === 'web' ? (
                        // --- Web Hosting Content ---
                        isWebSuccess ? (
                            <div className="text-center space-y-6">
                                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
                                    <CheckBadgeIcon className="w-10 h-10 text-green-600 dark:text-green-400" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                                        {t('publish.successTitle') || "Published Successfully!"}
                                    </h3>
                                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                                        {t('publish.successDesc') || "Your project is now live at:"}
                                    </p>
                                </div>
                                <div className="bg-gray-50 dark:bg-gray-900 p-3 rounded-lg border border-gray-200 dark:border-gray-700 flex items-center gap-2">
                                    <input readOnly value={fullUrl} className="bg-transparent flex-1 text-sm text-gray-600 dark:text-gray-300 focus:outline-none" />
                                    <button onClick={handleCopyLink} className="text-purple-600 hover:text-purple-700 font-medium text-xs px-2 py-1 bg-purple-50 dark:bg-purple-900/20 rounded">
                                        {t('common.copy') || "Copy"}
                                    </button>
                                </div>
                                <div className="flex gap-3">
                                    <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors">
                                        {t('common.close')}
                                    </button>
                                    <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors flex items-center justify-center">
                                        {t('common.open') || "Open Site"}
                                    </a>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        {t('publish.subdomainLabel') || "Choose your subdomain"}
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <div className="relative flex-1">
                                            <input
                                                type="text"
                                                value={subdomain}
                                                onChange={(e) => {
                                                    setSubdomain(e.target.value.toLowerCase());
                                                    setIsAvailable(null);
                                                    setWebError(null);
                                                }}
                                                placeholder="my-awesome-project"
                                                className={`w-full bg-gray-50 dark:bg-gray-900 border ${webError ? 'border-red-500' : isAvailable ? 'border-green-500' : 'border-gray-300 dark:border-gray-600'} rounded-lg px-4 py-2.5 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500`}
                                            />
                                            {isAvailable && <CheckBadgeIcon className="absolute end-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-500" />}
                                        </div>
                                        <span className="text-gray-500 dark:text-gray-400 font-medium">.platform.com</span>
                                    </div>
                                    {webError && <p className="mt-2 text-sm text-red-500">{webError}</p>}
                                    {isAvailable && <p className="mt-2 text-sm text-green-500">{t('publish.available') || "Available!"}</p>}
                                </div>
                                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                                    <h4 className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-1">{t('publish.infoTitle') || "What happens next?"}</h4>
                                    <p className="text-xs text-blue-600 dark:text-blue-400">
                                        {t('publish.infoDesc') || "Your project will be accessible to anyone on the internet at the link above."}
                                    </p>
                                </div>
                                <div className="mt-8 flex gap-3">
                                    <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors">
                                        {t('common.cancel')}
                                    </button>
                                    {isAvailable ? (
                                        <button onClick={handlePublishWeb} disabled={isPublishingWeb} className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                                            {isPublishingWeb ? t('common.processing') : (t('publish.confirm') || "Publish Now")}
                                        </button>
                                    ) : (
                                        <button onClick={handleCheckAvailability} disabled={isChecking || !subdomain} className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50">
                                            {isChecking ? t('common.checking') : (t('publish.checkAvailability') || "Check Availability")}
                                        </button>
                                    )}
                                </div>
                            </div>
                        )
                    ) : (
                        // --- Marketplace Content ---
                        <div className="space-y-4">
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

                            {marketplaceError && <p className="text-sm text-red-500">{marketplaceError}</p>}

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
                                                    setMarketplaceError("Please configure ImageKit settings in your Profile first.");
                                                    return;
                                                }
                                                try {
                                                    setMarketplaceError(null);
                                                    const { uploadImageToImageKit } = await import('../services/imageKitService');
                                                    const result = await uploadImageToImageKit(file, undefined, '/project_covers');
                                                    setCoverImage(result.url);
                                                } catch (err: any) {
                                                    console.error("Cover upload failed:", err);
                                                    setMarketplaceError("Failed to upload cover image: " + err.message);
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
                                <p className="text-xs text-gray-500 mt-1">Recommended size: 1200x630px</p>
                            </div>

                            <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                                <h4 className="text-sm font-semibold text-purple-800 dark:text-purple-300 mb-1">{t('publish.marketplaceInfoTitle') || "Community Review"}</h4>
                                <p className="text-xs text-purple-600 dark:text-purple-400">
                                    {t('publish.marketplaceInfoDesc') || "Your project will be submitted for review. Once approved, it will be listed in the marketplace for others to discover."}
                                </p>
                            </div>

                            <div className="mt-8 flex gap-3">
                                <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors">
                                    {t('common.cancel')}
                                </button>
                                <button
                                    onClick={handleSubmitMarketplace}
                                    disabled={isSubmittingMarketplace}
                                    className="flex-1 px-4 py-2.5 text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {isSubmittingMarketplace ? t('common.submitting') || "Submitting..." : (t('publish.submitForReview') || "Submit for Review")}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PublishModal;
