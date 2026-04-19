// components/SettingsPage.tsx
import * as React from 'react';
import { ArrowLeftIcon, ExclamationTriangleIcon, KeyIcon, LightBulbIcon, LoadingSpinner, GlobeAltIcon, StoreIcon, CheckIcon, XMarkIcon } from './icons';
import { changeUserPassword, deleteUserAccount } from '../services/authService';
import { submitFeedback } from '../services/firebaseService';
import { useApp } from '../context/AppContext';
import { useSupabase } from '../context/SupabaseContext';
import { testSupabaseConnection } from '../services/supabaseSqlService';

interface SettingsPageProps {
    onBack: () => void;
    showToast: (message: string) => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({ onBack, showToast }) => {
    const { t, language, setLanguage } = useApp();
    const [isDeleting, setIsDeleting] = React.useState(false);
    const [isChangingPassword, setIsChangingPassword] = React.useState(false);
    const [isSubmittingFeedback, setIsSubmittingFeedback] = React.useState(false);

    const [oldPassword, setOldPassword] = React.useState('');
    const [newPassword, setNewPassword] = React.useState('');
    const [confirmPassword, setConfirmPassword] = React.useState('');

    const [feedbackType, setFeedbackType] = React.useState<'Bug Report' | 'Feature Request' | 'General Feedback'>('General Feedback');
    const [feedbackMessage, setFeedbackMessage] = React.useState('');

    // Supabase Settings
    const {
        supabaseProjectUrl, setSupabaseProjectUrl,
        supabaseAnonKey, setSupabaseAnonKey,
        supabaseServiceRoleKey, setSupabaseServiceRoleKey
    } = useSupabase();
    const [isTestingSupabase, setIsTestingSupabase] = React.useState(false);

    const handleTestSupabase = async () => {
        if (!supabaseProjectUrl || !supabaseServiceRoleKey) {
            showToast(t('settings.fillRequiredFields') || "Please fill Project URL and Service Role Key");
            return;
        }
        setIsTestingSupabase(true);
        try {
            const success = await testSupabaseConnection(supabaseProjectUrl, supabaseServiceRoleKey);
            if (success) {
                showToast(t('settings.connectionSuccess') || "Connection Successful!");
            } else {
                showToast(t('settings.connectionFailed') || "Connection Failed. Check credentials.");
            }
        } catch (error) {
            showToast(t('settings.connectionError') || "Error connecting to Supabase.");
        } finally {
            setIsTestingSupabase(false);
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            showToast(t('settings.passwordsDoNotMatch'));
            return;
        }
        if (newPassword.length < 6) {
            showToast(t('settings.passwordTooShort'));
            return;
        }

        setIsChangingPassword(true);
        const response = await changeUserPassword(oldPassword, newPassword);
        if (response.success) {
            showToast(t('settings.passwordChangedSuccess'));
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } else {
            showToast(response.message || t('settings.passwordChangedError'));
        }
        setIsChangingPassword(false);
    };

    const handleDeleteAccount = async () => {
        if (!window.confirm(t('settings.deleteAccountConfirm'))) {
            return;
        }
        setIsDeleting(true);
        const response = await deleteUserAccount();
        if (response.success) {
            showToast(t('settings.accountDeletedSuccess'));
            // The onAuthChange listener in App.tsx will handle logging out.
        } else {
            showToast(response.message || t('settings.accountDeletedError'));
        }
        setIsDeleting(false);
    };

    const handleFeedbackSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!feedbackMessage.trim()) {
            showToast(t('settings.feedbackMessageRequired'));
            return;
        }
        setIsSubmittingFeedback(true);
        try {
            await submitFeedback(feedbackType, feedbackMessage);
            showToast(t('settings.feedbackSubmittedSuccess'));
            setFeedbackMessage('');
            setFeedbackType('General Feedback');
        } catch (error) {
            showToast(t('settings.feedbackSubmittedError'));
        } finally {
            setIsSubmittingFeedback(false);
        }
    };

    return (
        <div className="bg-gray-50 dark:bg-gray-900 min-h-screen text-gray-900 dark:text-white">
            <header className="bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 p-4 flex justify-between items-center sticky top-0 z-10">
                <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 rounded-md transition-colors">
                    <ArrowLeftIcon className="w-4 h-4" />
                    <span>{t('common.backToEditor')}</span>
                </button>
                <h1 className="text-xl font-bold">{t('settings.title')}</h1>
                <div className="w-[130px]"></div> {/* Spacer */}
            </header>
            <main className="max-w-2xl mx-auto p-4 md:p-8 space-y-8">
                {/* Language Section */}
                <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 shadow-md">
                    <div className="flex items-center gap-3 mb-4">
                        <GlobeAltIcon className="w-6 h-6 text-blue-500" />
                        <h2 className="text-lg font-semibold">{t('settings.languageTitle')}</h2>
                    </div>
                    <div className="flex gap-4">
                        <button
                            onClick={() => setLanguage('en')}
                            className={`flex-1 py-2 rounded-md transition-colors ${language === 'en' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700'}`}
                        >
                            English
                        </button>
                        <button
                            onClick={() => setLanguage('ar')}
                            className={`flex-1 py-2 rounded-md transition-colors ${language === 'ar' ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700'}`}
                        >
                            العربية
                        </button>
                    </div>
                </div>

                {/* Feedback Section */}
                <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 shadow-md">
                    <div className="flex items-center gap-3 mb-4">
                        <LightBulbIcon className="w-6 h-6 text-yellow-500" />
                        <h2 className="text-lg font-semibold">{t('settings.feedbackTitle')}</h2>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                        {t('settings.feedbackDescription')}
                    </p>
                    <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                        <select
                            value={feedbackType}
                            onChange={(e) => setFeedbackType(e.target.value as any)}
                            className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none border border-gray-300 dark:border-gray-600"
                        >
                            <option value="General Feedback">{t('settings.feedbackTypeGeneral')}</option>
                            <option value="Feature Request">{t('settings.feedbackTypeFeature')}</option>
                            <option value="Bug Report">{t('settings.feedbackTypeBug')}</option>
                        </select>
                        <textarea
                            value={feedbackMessage}
                            onChange={(e) => setFeedbackMessage(e.target.value)}
                            rows={4}
                            placeholder={t('settings.feedbackPlaceholder')}
                            className="w-full bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-md p-2 focus:ring-2 focus:ring-blue-500 focus:outline-none border border-gray-300 dark:border-gray-600"
                        />
                        <div className="text-end">
                            <button type="submit" disabled={isSubmittingFeedback} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center ms-auto">
                                {isSubmittingFeedback && <LoadingSpinner className="w-4 h-4 me-2" />}
                                {isSubmittingFeedback ? t('settings.submitting') : t('settings.submitFeedbackButton')}
                            </button>
                        </div>
                    </form>
                </div>



                {/* Supabase Configuration Section */}
                <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 shadow-md">
                    <div className="flex items-center gap-3 mb-4">
                        <StoreIcon className="w-6 h-6 text-green-500" />
                        <h2 className="text-lg font-semibold">{t('settings.supabaseTitle') || "Supabase Configuration"}</h2>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                        {t('settings.supabaseDescription') || "Configure your Supabase project to enable AI backend generation. These keys are stored locally in your browser."}
                    </p>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('settings.supabaseUrl') || "Project URL"}
                                <span className="text-xs text-gray-400 ml-2">(https://xyz.supabase.co)</span>
                            </label>
                            <input
                                type="text"
                                value={supabaseProjectUrl}
                                onChange={e => setSupabaseProjectUrl(e.target.value)}
                                placeholder="https://your-project.supabase.co"
                                className="w-full bg-gray-100 dark:bg-gray-700 p-2 rounded-md border border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('settings.supabaseAnonKey') || "Anon Key"}
                                <span className="text-xs text-gray-400 ml-2">(Public)</span>
                            </label>
                            <input
                                type="password"
                                value={supabaseAnonKey}
                                onChange={e => setSupabaseAnonKey(e.target.value)}
                                placeholder="eyJh..."
                                className="w-full bg-gray-100 dark:bg-gray-700 p-2 rounded-md border border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                {t('settings.supabaseServiceKey') || "Service Role Key"}
                                <span className="text-xs text-red-400 ml-2 font-bold mb-1 block md:inline md:mb-0">(Secret - For Table Creation)</span>
                            </label>
                            <input
                                type="password"
                                value={supabaseServiceRoleKey}
                                onChange={e => setSupabaseServiceRoleKey(e.target.value)}
                                placeholder="eyJh..."
                                className="w-full bg-gray-100 dark:bg-gray-700 p-2 rounded-md border border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:outline-none text-sm"
                            />
                        </div>
                        <div className="pt-2 flex justify-end">
                            <button
                                onClick={handleTestSupabase}
                                disabled={isTestingSupabase}
                                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50 flex items-center gap-2"
                            >
                                {isTestingSupabase ? <LoadingSpinner className="w-4 h-4 text-gray-500" /> : <CheckIcon className="w-4 h-4" />}
                                {t('settings.testConnection') || "Test Connection"}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Account Management Section */}
                <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700 shadow-md">
                    <div className="flex items-center gap-3 mb-4">
                        <KeyIcon className="w-6 h-6 text-gray-500 dark:text-gray-400" />
                        <h2 className="text-lg font-semibold">{t('settings.accountManagementTitle')}</h2>
                    </div>

                    <form onSubmit={handleChangePassword} className="space-y-4 pb-6 border-b border-gray-200 dark:border-gray-700">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.currentPassword')}</label>
                            <input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} required className="w-full bg-gray-100 dark:bg-gray-700 p-2 rounded-md border border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.newPassword')}</label>
                            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="w-full bg-gray-100 dark:bg-gray-700 p-2 rounded-md border border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:outline-none" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('settings.confirmNewPassword')}</label>
                            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className="w-full bg-gray-100 dark:bg-gray-700 p-2 rounded-md border border-gray-300 dark:border-gray-600 focus:ring-blue-500 focus:outline-none" />
                        </div>
                        <div className="text-end">
                            <button type="submit" disabled={isChangingPassword} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center ms-auto">
                                {isChangingPassword && <LoadingSpinner className="w-4 h-4 me-2" />}
                                {isChangingPassword ? t('settings.saving') : t('settings.changePasswordButton')}
                            </button>
                        </div>
                    </form>

                    <div className="flex items-center justify-between pt-6">
                        <div>
                            <h3 className="font-medium text-red-600 dark:text-red-500">{t('settings.deleteAccountTitle')}</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{t('settings.deleteAccountDescription')}</p>
                        </div>
                        <button onClick={handleDeleteAccount} disabled={isDeleting} className="flex items-center gap-2 px-3 py-1.5 text-sm bg-red-600/10 text-red-600 dark:text-red-500 dark:bg-red-500/20 hover:bg-red-600/20 dark:hover:bg-red-500/30 rounded-md transition-colors disabled:opacity-50">
                            {isDeleting ? <LoadingSpinner className="w-4 h-4" /> : <ExclamationTriangleIcon className="w-4 h-4" />}
                            <span>{t('settings.deleteButton')}</span>
                        </button>
                    </div>
                </div>
            </main >
        </div >
    );
};

export default SettingsPage;
