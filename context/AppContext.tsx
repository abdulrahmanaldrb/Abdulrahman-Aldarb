import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthChange } from '../services/authService';
import { getUserProfile, updateUserProfile } from '../services/firebaseService';
import { UserCredentials, Announcement } from '../types';
import { initTelemetry } from '../services/analyticsService';
import { enTranslations, arTranslations } from '../locales/index';
import { getActiveAnnouncements } from '../services/firebaseService';

// Types
export type AppTheme = 'light' | 'dark';
export type Language = 'en' | 'ar';

interface AppContextType {
    user: UserCredentials | null;
    isAdmin: boolean;
    theme: AppTheme;
    language: Language;
    setLanguage: (lang: Language) => void;
    toggleTheme: () => void;
    t: (key: string, replacements?: { [key: string]: string }) => string;
    authInitialized: boolean;
    activeAnnouncement: Announcement | null;
    dismissAnnouncement: () => void;
    showProfileModal: boolean;
    setShowProfileModal: (show: boolean) => void;
    profileDefaults: any;
    updateProfile: (data: any) => Promise<void>;
    setIsAdmin: (isAdmin: boolean) => void;
    setUser: (user: UserCredentials | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // State
    const [user, setUser] = useState<UserCredentials | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [authInitialized, setAuthInitialized] = useState(false);
    const [theme, setTheme] = useState<AppTheme>('dark');
    const [language, setLanguage] = useState<Language>('ar');
    const [activeAnnouncement, setActiveAnnouncement] = useState<Announcement | null>(null);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [profileDefaults, setProfileDefaults] = useState({});

    // Language
    const t = (key: string, replacements?: { [key: string]: string }) => {
        const translations = language === 'en' ? enTranslations : arTranslations;
        const keys = key.split('.');
        let value: any = translations;

        for (const k of keys) {
            if (value && typeof value === 'object' && k in value) {
                value = value[k as keyof typeof value];
            } else {
                value = undefined;
                break;
            }
        }

        let text = (typeof value === 'string' ? value : key);

        if (replacements && typeof text === 'string') {
            Object.entries(replacements).forEach(([k, v]) => {
                text = text.replace(`{${k}}`, v);
            });
        }
        return text;
    };

    // Theme Effect
    useEffect(() => {
        const savedTheme = localStorage.getItem('theme') as AppTheme | null;
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setTheme(savedTheme || (prefersDark ? 'dark' : 'light'));
    }, []);

    useEffect(() => {
        if (theme === 'dark') document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', theme);
    }, [theme]);

    const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

    // Auth Effect
    useEffect(() => {
        const unsubscribe = onAuthChange(async (firebaseUser) => {
            if (firebaseUser && firebaseUser.email) {
                if (isAdmin) return;
                const currentUser = { email: firebaseUser.email, uid: firebaseUser.uid };
                setUser(currentUser);
                try {
                    const prof = await getUserProfile(firebaseUser.uid);
                    if (!prof?.phone || !prof?.address || !prof?.displayName) {
                        setProfileDefaults({
                            displayName: prof?.displayName || firebaseUser.displayName || firebaseUser.email.split('@')[0],
                            firstName: (prof as any)?.firstName,
                            lastName: (prof as any)?.lastName,
                            phone: (prof as any)?.phone,
                            address: (prof as any)?.address,
                            photoURL: (prof as any)?.photoURL || firebaseUser.photoURL,
                        });
                        setShowProfileModal(true);
                    }
                } catch (e) { /* ignore */ }
            } else {
                if (!isAdmin) {
                    setUser(null);
                    setIsAdmin(false);
                }
            }
            setAuthInitialized(true);
        });
        return () => unsubscribe();
    }, [isAdmin]);

    // Telemetry
    useEffect(() => {
        if (authInitialized) {
            try { initTelemetry(language); } catch { }
        }
    }, [authInitialized, language]);

    // Announcements
    useEffect(() => {
        const checkAnnouncements = async () => {
            try {
                const dismissed = JSON.parse(localStorage.getItem('dismissedAnnouncements') || '[]');
                const announcements = await getActiveAnnouncements();
                const firstUndismissed = announcements.find(a => !dismissed.includes(a.id));
                setActiveAnnouncement(firstUndismissed || null);
            } catch (error) {
                console.error("Failed to fetch announcements:", error);
            }
        };
        if (user && !isAdmin) {
            checkAnnouncements();
        }
    }, [user, isAdmin]);

    const dismissAnnouncement = () => {
        if (activeAnnouncement) {
            const dismissed = JSON.parse(localStorage.getItem('dismissedAnnouncements') || '[]');
            dismissed.push(activeAnnouncement.id);
            localStorage.setItem('dismissedAnnouncements', JSON.stringify(dismissed));
            setActiveAnnouncement(null);
        }
    };

    const updateProfile = async (data: any) => {
        if (!user) return;
        await updateUserProfile(user.uid, data);
        setShowProfileModal(false);
    };

    return (
        <AppContext.Provider value={{
            user, isAdmin, theme, language, setLanguage, toggleTheme, t,
            authInitialized, activeAnnouncement, dismissAnnouncement,
            showProfileModal, setShowProfileModal, profileDefaults, updateProfile,
            setIsAdmin, setUser
        }}>
            {children}
        </AppContext.Provider>
    );
};

export const useApp = () => {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useApp must be used within an AppProvider');
    }
    return context;
};
