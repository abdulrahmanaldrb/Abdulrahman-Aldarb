
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface SupabaseContextType {
    supabaseProjectUrl: string;
    setSupabaseProjectUrl: (url: string) => void;
    supabaseAnonKey: string;
    setSupabaseAnonKey: (key: string) => void;
    supabaseServiceRoleKey: string;
    setSupabaseServiceRoleKey: (key: string) => void;
    isConfigured: boolean;
}

const SupabaseContext = createContext<SupabaseContextType | undefined>(undefined);

export const SupabaseProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [supabaseProjectUrl, setSupabaseProjectUrlState] = useState('');
    const [supabaseAnonKey, setSupabaseAnonKeyState] = useState('');
    const [supabaseServiceRoleKey, setSupabaseServiceRoleKeyState] = useState('');

    useEffect(() => {
        // Load from localStorage on mount
        const storedUrl = localStorage.getItem('nexus_supabaseProjectUrl');
        const storedAnonKey = localStorage.getItem('nexus_supabaseAnonKey');
        const storedServiceRoleKey = localStorage.getItem('nexus_supabaseServiceRoleKey');

        if (storedUrl) setSupabaseProjectUrlState(storedUrl);
        if (storedAnonKey) setSupabaseAnonKeyState(storedAnonKey);
        if (storedServiceRoleKey) setSupabaseServiceRoleKeyState(storedServiceRoleKey);
    }, []);

    const setSupabaseProjectUrl = (url: string) => {
        setSupabaseProjectUrlState(url);
        localStorage.setItem('nexus_supabaseProjectUrl', url);
    };

    const setSupabaseAnonKey = (key: string) => {
        setSupabaseAnonKeyState(key);
        localStorage.setItem('nexus_supabaseAnonKey', key);
    };

    const setSupabaseServiceRoleKey = (key: string) => {
        setSupabaseServiceRoleKeyState(key);
        localStorage.setItem('nexus_supabaseServiceRoleKey', key);
    };

    const isConfigured = !!(supabaseProjectUrl && supabaseAnonKey && supabaseServiceRoleKey);

    return (
        <SupabaseContext.Provider value={{
            supabaseProjectUrl,
            setSupabaseProjectUrl,
            supabaseAnonKey,
            setSupabaseAnonKey,
            supabaseServiceRoleKey,
            setSupabaseServiceRoleKey,
            isConfigured
        }}>
            {children}
        </SupabaseContext.Provider>
    );
};

export const useSupabase = () => {
    const context = useContext(SupabaseContext);
    if (context === undefined) {
        throw new Error('useSupabase must be used within a SupabaseProvider');
    }
    return context;
};
