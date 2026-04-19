// components/MyProfile.tsx
import * as React from 'react';
import { getUserProfile, updateUserProfile, getProjectsByCreatorId } from '../services/firebaseService';

import { UserProfileData } from '../types';
import { ArrowLeftIcon, LoadingSpinner, UserIcon, PencilIcon, LinkIcon, GitHubIcon } from './icons';
import { auth } from '../firebaseConfig';
import { useApp } from '../context/AppContext';

interface MyProfileProps {
    onBack: () => void;
    showToast: (message: string) => void;
}

// Moved outside the component to prevent re-declaration on every render, fixing the focus loss bug.
const InfoField = ({ label, value }: { label: string, value: React.ReactNode }) => (
    <div>
        <label className="block text-sm font-medium text-gray-500 dark:text-gray-400">{label}</label>
        <div className="mt-1 text-base text-gray-800 dark:text-gray-200">{value || <span className="text-gray-400 dark:text-gray-500">Not set</span>}</div>
    </div>
);

// Moved outside the component to prevent re-declaration on every render, fixing the focus loss bug.
const EditField = ({ label, name, value, onChange, placeholder, type = 'text' }: { label: string, name: string, value: any, onChange: any, placeholder: string, type?: string }) => (
    <div>
        <label htmlFor={name} className="block text-sm font-medium text-gray-500 dark:text-gray-400">{label}</label>
        <input
            type={type}
            id={name}
            name={name}
            value={value || ''}
            onChange={onChange}
            placeholder={placeholder}
            className="mt-1 w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none border border-gray-300 dark:border-gray-600"
        />
    </div>
);

const MyProfile: React.FC<MyProfileProps> = ({ onBack, showToast }) => {
    const { t } = useApp();
    const [profile, setProfile] = React.useState<UserProfileData | null>(null);
    const [isLoading, setIsLoading] = React.useState(true);
    const [isEditing, setIsEditing] = React.useState(false);
    const [isSaving, setIsSaving] = React.useState(false);
    const [formData, setFormData] = React.useState<Partial<UserProfileData>>({});
    const [selectedPhoto, setSelectedPhoto] = React.useState<File | null>(null);
    const [warning, setWarning] = React.useState<string | null>(null);
    const [projectCount, setProjectCount] = React.useState(0);
    const previewPhoto = React.useMemo(() => selectedPhoto ? URL.createObjectURL(selectedPhoto) : (formData.photoURL || profile?.photoURL || ''), [selectedPhoto, formData.photoURL, profile?.photoURL]);

    const userId = auth.currentUser?.uid;

    const fetchProfile = React.useCallback(async () => {
        if (!userId) {
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        try {
            const [profileData, projects] = await Promise.all([
                getUserProfile(userId),
                getProjectsByCreatorId(userId)
            ]);
            setProfile(profileData);
            setFormData(profileData || {});
            setProjectCount(projects.length);
        } catch (error) {
            console.error("Failed to fetch profile:", error);
            showToast(t('userProfile.errorLoadData'));
        } finally {
            setIsLoading(false);
        }
    }, [userId, showToast, t]);

    React.useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSkillsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const skillsArray = e.target.value.split(',').map(skill => skill.trim()).filter(Boolean);
        setFormData({ ...formData, skills: skillsArray });
    };

    const handleSave = async () => {
        if (!userId) return;
        setIsSaving(true);
        try {
            // Prepare data to save
            let newPhotoURL = formData.photoURL;
            if (selectedPhoto) {
                // Check for ImageKit credentials
                const { IK_PRIVATE_KEY } = await import('../constants');
                const ikPrivateKey = localStorage.getItem('IK_PRIVATE_KEY') || IK_PRIVATE_KEY;

                if (ikPrivateKey) {
                    try {
                        const { uploadImageToImageKit } = await import('../services/imageKitService');
                        const result = await uploadImageToImageKit(selectedPhoto, undefined, '/profiles');
                        newPhotoURL = result.url;
                    } catch (ikError: any) {
                        console.error("ImageKit upload failed:", ikError);
                        setWarning(t('profile.error.uploadFailed', { error: ikError.message }));
                    }
                } else {
                    setWarning(t('profile.error.configureImageKit'));
                }
            }
            const dataToSave = { ...formData, photoURL: newPhotoURL } as Partial<UserProfileData>;
            await updateUserProfile(userId, dataToSave);
            setProfile(prev => ({ ...(prev as UserProfileData), ...dataToSave }));
            setIsEditing(false);
            showToast(t('userProfile.successUpdate'));
        } catch (error) {
            console.error("Failed to save profile:", error);
            showToast(t('userProfile.errorUpdate'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = () => {
        setFormData(profile || {});
        setIsEditing(false);
    };

    if (isLoading) {
        return <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900"><LoadingSpinner className="w-8 h-8" /></div>;
    }

    if (!profile) {
        return (
            <div className="bg-gray-50 dark:bg-gray-900 min-h-screen text-gray-900 dark:text-white flex flex-col items-center justify-center">
                <h2 className="text-xl font-semibold mb-4">{t('userProfile.loadError')}</h2>
                <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 rounded-md transition-colors">
                    <ArrowLeftIcon className="w-4 h-4" />
                    <span>{t('userProfile.goBack')}</span>
                </button>
            </div>
        );
    }

    return (
        <div className="bg-gray-50 dark:bg-gray-900 min-h-screen text-gray-900 dark:text-white">
            <header className="bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 p-4 flex justify-between items-center sticky top-0 z-10">
                <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 rounded-md transition-colors">
                    <ArrowLeftIcon className="w-4 h-4" />
                    <span>{t('common.backToEditor')}</span>
                </button>
                <h1 className="text-xl font-bold">{t('userProfile.myProfile')}</h1>
                {!isEditing && (
                    <button onClick={() => setIsEditing(true)} className="flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors">
                        <PencilIcon className="w-4 h-4" />
                        <span>{t('userProfile.editProfile')}</span>
                    </button>
                )}
            </header>
            <main className="max-w-4xl mx-auto p-4 md:p-8">
                <div className="bg-white dark:bg-gray-800 rounded-lg p-6 mb-8 flex flex-col sm:flex-row items-center gap-6 border border-gray-200 dark:border-gray-700 shadow-md">
                    <div className="flex flex-col items-center gap-2">
                        {previewPhoto ? (
                            <img src={previewPhoto} alt="Profile" className="w-24 h-24 rounded-full object-cover border border-gray-300 dark:border-gray-600" />
                        ) : (
                            <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-full">
                                <UserIcon className="w-20 h-20 text-blue-500 dark:text-blue-400" />
                            </div>
                        )}
                        {isEditing && (
                            <input type="file" accept="image/*" onChange={e => setSelectedPhoto(e.target.files?.[0] || null)} className="text-xs" />
                        )}
                    </div>
                    <div className="flex-1 text-center sm:text-left">
                        {isEditing ? (
                            <input
                                type="text"
                                name="displayName"
                                value={formData.displayName || ''}
                                onChange={handleInputChange}
                                placeholder={t('userProfile.yourName')}
                                className="text-2xl font-bold bg-transparent border-b-2 border-gray-300 dark:border-gray-600 focus:border-blue-500 focus:outline-none w-full"
                            />
                        ) : (
                            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{profile.displayName || profile.email.split('@')[0]}</h1>
                        )}
                        <p className="text-sm text-gray-500 dark:text-gray-400">{profile.email}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{t('userProfile.joinedOn', { date: new Date(profile.createdAt?.toDate()).toLocaleDateString() })}</p>
                    </div>
                    <div className="flex gap-6 text-center border-t sm:border-t-0 sm:border-l border-gray-200 dark:border-gray-700 pt-4 sm:pt-0 sm:pl-6">
                        <div>
                            <p className="text-3xl font-bold">{projectCount}</p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{t('userProfile.projects')}</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 shadow-md">
                    {isEditing ? (
                        <div className="space-y-4">
                            {warning && <div className="text-yellow-800 bg-yellow-500/10 p-2 rounded text-sm">{warning}</div>}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <EditField label={t('profile.firstName')} name="firstName" value={formData.firstName} onChange={handleInputChange} placeholder={t('profile.firstName')} />
                                <EditField label={t('profile.lastName')} name="lastName" value={formData.lastName} onChange={handleInputChange} placeholder={t('profile.lastName')} />
                                <EditField label={t('profile.phone')} name="phone" value={formData.phone} onChange={handleInputChange} placeholder="e.g. +966..." />
                                <EditField label={t('profile.address')} name="address" value={formData.address} onChange={handleInputChange} placeholder={t('profile.address')} />
                                <EditField label={t('profile.photoUrl')} name="photoURL" value={formData.photoURL} onChange={handleInputChange} placeholder="http://localhost:4001/uploads/images/..." />
                            </div>
                            <div>
                                <label htmlFor="bio" className="block text-sm font-medium text-gray-500 dark:text-gray-400">{t('userProfile.bio')}</label>
                                <textarea
                                    id="bio"
                                    name="bio"
                                    rows={3}
                                    value={formData.bio || ''}
                                    onChange={handleInputChange}
                                    placeholder={t('userProfile.bioPlaceholder')}
                                    className="mt-1 w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none border border-gray-300 dark:border-gray-600"
                                />
                            </div>
                            <EditField label={t('userProfile.skills')} name="skills" value={(formData.skills || []).join(', ')} onChange={handleSkillsChange} placeholder={t('userProfile.skillsPlaceholder')} />
                            <EditField label={t('userProfile.websiteUrl')} name="website" value={formData.website} onChange={handleInputChange} placeholder="https://my-portfolio.com" />
                            <EditField label={t('userProfile.githubUrl')} name="github" value={formData.github} onChange={handleInputChange} placeholder="https://github.com/username" />

                            <div className="flex justify-end gap-3 pt-4">
                                <button onClick={handleCancel} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-200 dark:bg-gray-600 rounded-md hover:bg-gray-300 dark:hover:bg-gray-500">{t('profile.cancel')}</button>
                                <button onClick={handleSave} disabled={isSaving} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center">
                                    {isSaving && <LoadingSpinner className="w-4 h-4 mr-2" />}
                                    {isSaving ? t('profile.saving') : t('userProfile.saveChanges')}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <InfoField label={t('profile.displayName')} value={`${profile.firstName || ''} ${profile.lastName || ''}`.trim() || <span className="text-gray-400 dark:text-gray-500">{t('userProfile.notSet')}</span>} />
                            <InfoField label={t('profile.phone')} value={profile.phone} />
                            <InfoField label={t('profile.address')} value={profile.address} />
                            <InfoField label={t('userProfile.bio')} value={<p className="whitespace-pre-wrap">{profile.bio}</p>} />
                            <InfoField label={t('userProfile.skills')} value={
                                <div className="flex flex-wrap gap-2">
                                    {profile.skills && profile.skills.length > 0 ? profile.skills.map(skill => (
                                        <span key={skill} className="bg-blue-100 dark:bg-blue-600/50 text-blue-800 dark:text-blue-300 text-xs font-medium px-2.5 py-1 rounded-full">{skill}</span>
                                    )) : <span className="text-gray-400 dark:text-gray-500">{t('userProfile.noSkills')}</span>}
                                </div>
                            } />
                            <InfoField label="Links" value={
                                <div className="flex items-center gap-4">
                                    {profile.website && <a href={profile.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-blue-500 hover:underline"><LinkIcon className="w-4 h-4" /> Website</a>}
                                    {profile.github && <a href={profile.github} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-blue-500 hover:underline"><GitHubIcon className="w-4 h-4" /> GitHub</a>}
                                    {!profile.website && !profile.github && <span className="text-gray-400 dark:text-gray-500">{t('userProfile.noLinks')}</span>}
                                </div>
                            } />
                        </div>
                    )}
                </div>

            </main>
        </div>
    );
};

export default MyProfile;
