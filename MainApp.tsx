import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ProjectProvider } from './context/ProjectContext';
import MainLayout from './layouts/MainLayout';
import HomePage from './pages/HomePage';
import { MarketplacePage } from './pages/MarketplacePage';
import MarketplaceProjectPage from './pages/MarketplaceProjectPage';
import UserProfilePage from './pages/UserProfilePage';
import MyProfilePage from './pages/MyProfilePage';
import Login from './components/Login';
import LandingPage from './components/LandingPage';
import PublishedProjectViewer from './components/PublishedProjectViewer';
import * as authService from './services/authService';
import { LoadingSpinner } from './components/icons';
import AdminPage from './pages/AdminPage';
import SettingsPage from './pages/SettingsPage';
import { SupabaseProvider } from './context/SupabaseContext';
import MobilePreviewPage from './pages/MobilePreviewPage';

// Protected Route Wrapper
const RequireAuth = ({ children }: { children: React.ReactElement }) => {
    const { user, loading } = useApp();
    const location = useLocation();

    if (loading) {
        return <div className="h-screen w-screen flex items-center justify-center bg-[#0f172a]"><LoadingSpinner className="w-10 h-10 text-blue-500" /></div>;
    }

    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
};

const AppContent: React.FC = () => {
    const { user, setUser, loading, setIsAdmin, isAdmin } = useApp();

    const handleLogin = async (email: string, password: string) => {
        // Admin backdoor
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedPass = password.trim();

        if (normalizedEmail === 'admin71275@gmail.com' && normalizedPass === '00000000') {
            const adminUser = {
                uid: 'admin_71275',
                email: 'admin71275@gmail.com',
                displayName: 'Super Admin',
                photoURL: null,
                emailVerified: true,
                isAnonymous: false,
                metadata: {},
                providerData: [],
                refreshToken: '',
                tenantId: null,
                delete: async () => { },
                getIdToken: async () => '',
                getIdTokenResult: async () => ({} as any),
                reload: async () => { },
                toJSON: () => ({}),
                phoneNumber: null,
                providerId: 'custom'
            };
            setUser(adminUser as any);
            setIsAdmin(true);
            return;
        }
        await authService.signIn(email, password);
    };

    if (loading) {
        return <div className="h-screen w-screen flex items-center justify-center bg-[#0f172a]"><LoadingSpinner className="w-10 h-10 text-blue-500" /></div>;
    }

    return (
        <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/preview/:projectId" element={<MobilePreviewPage />} />
            <Route path="/login" element={user ? (isAdmin ? <Navigate to="/admin" replace /> : <Navigate to="/app" replace />) : <Login onLogin={handleLogin} onSignUp={authService.signUp} />} />

            {/* Protected Routes */}
            <Route path="/app" element={<RequireAuth><MainLayout><HomePage /></MainLayout></RequireAuth>} />
            <Route path="/marketplace" element={<RequireAuth><MainLayout><MarketplacePage /></MainLayout></RequireAuth>} />
            <Route path="/marketplace/:id" element={<RequireAuth><MainLayout><MarketplaceProjectPage /></MainLayout></RequireAuth>} />
            <Route path="/user/:userId" element={<RequireAuth><MainLayout><UserProfilePage /></MainLayout></RequireAuth>} />
            <Route path="/profile" element={<RequireAuth><MainLayout><MyProfilePage /></MainLayout></RequireAuth>} />
            <Route path="/settings" element={<RequireAuth><MainLayout><SettingsPage /></MainLayout></RequireAuth>} />

            {/* Admin Routes */}
            <Route path="/admin" element={<RequireAuth><AdminPage /></RequireAuth>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
};

const App: React.FC = () => {
    // Subdomain Detection Logic
    const hostname = window.location.hostname;
    const parts = hostname.split('.');
    let subdomain = '';

    const MAIN_DOMAINS = ['buildingwebai.vercel.app', 'localhost', '127.0.0.1'];

    if (parts.length > 2 && parts[0] !== 'www' && !hostname.includes('buildingwebai.vercel.app')) {
        subdomain = parts[0];
    }

    // DEV/TESTING LOGIC
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('subdomain')) {
        subdomain = urlParams.get('subdomain') || '';
    }

    if (subdomain) {
        return <PublishedProjectViewer subdomain={subdomain} />;
    }


    return (
        <BrowserRouter>
            <AppProvider>
                <SupabaseProvider>
                    <ProjectProvider>
                        <AppContent />
                    </ProjectProvider>
                </SupabaseProvider>
            </AppProvider>
        </BrowserRouter>
    );

};

export default App;
