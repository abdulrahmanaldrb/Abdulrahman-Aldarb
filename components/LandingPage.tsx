import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
    SparklesIcon,
    CodeBracketIcon,
    RocketLaunchIcon,
    ArrowRightIcon,
    CheckBadgeIcon,
    UserIcon,
    CpuChipIcon,
    GlobeAltIcon,
    EyeIcon,
    StoreIcon
} from './icons';
import { getTopProjects } from '../services/firebaseService';
import { TopProjectInfo } from '../types';

const LandingPage: React.FC = () => {
    const { user, t, language, setLanguage } = useApp();
    const navigate = useNavigate();
    const [prompt, setPrompt] = useState('');
    const [topProjects, setTopProjects] = useState<TopProjectInfo[]>([]);

    useEffect(() => {
        const fetchProjects = async () => {
            const projects = await getTopProjects(3);
            setTopProjects(projects);
        };
        fetchProjects();
    }, []);

    const handleStartBuilding = (e: React.FormEvent) => {
        e.preventDefault();
        if (!prompt.trim()) return;

        // Save prompt for the editor
        localStorage.setItem('pendingPrompt', prompt);

        if (user) {
            navigate('/app');
        } else {
            navigate('/login');
        }
    };

    const toggleLanguage = () => {
        setLanguage(language === 'en' ? 'ar' : 'en');
    };

    const isRTL = language === 'ar';

    return (
        <div className={`min-h-screen bg-[#0f172a] text-white font-cairo overflow-x-hidden ${isRTL ? 'rtl' : 'ltr'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Header */}
            <header className="fixed top-0 left-0 right-0 z-50 bg-[#0f172a]/80 backdrop-blur-md border-b border-white/10">
                <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                            <SparklesIcon className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">
                            AI Builder
                        </span>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={toggleLanguage}
                            className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
                        >
                            {language === 'en' ? 'العربية' : 'English'}
                        </button>
                        {user ? (
                            <button
                                onClick={() => navigate('/app')}
                                className="px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/10 rounded-lg text-sm font-medium transition-all"
                            >
                                {t('landing.goToApp')}
                            </button>
                        ) : (
                            <button
                                onClick={() => navigate('/login')}
                                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all shadow-lg shadow-blue-500/20"
                            >
                                {t('landing.login')}
                            </button>
                        )}
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className="relative pt-40 pb-20 px-6">
                {/* Background Effects */}
                <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-blue-500/20 rounded-full blur-[120px] -z-10" />
                <div className="absolute bottom-0 right-0 w-[800px] h-[600px] bg-purple-500/10 rounded-full blur-[100px] -z-10" />

                <div className="max-w-4xl mx-auto text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 mb-8 animate-fade-in">
                        <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                        <span className="text-sm text-gray-300">Powered by Gemini 3.0</span>
                    </div>

                    <h1 className="text-5xl md:text-7xl font-bold mb-8 leading-tight bg-clip-text text-transparent bg-gradient-to-b from-white via-white to-gray-400">
                        {t('landing.hero.title')}
                    </h1>

                    <p className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto leading-relaxed">
                        {t('landing.hero.subtitle')}
                    </p>

                    {/* Magic Input */}
                    <form onSubmit={handleStartBuilding} className="relative max-w-2xl mx-auto group">
                        <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200" />
                        <div className="relative flex items-center bg-[#1e293b] rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
                            <input
                                type="text"
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                placeholder={t('landing.hero.placeholder')}
                                className="w-full px-6 py-5 bg-transparent text-lg text-white placeholder-gray-500 focus:outline-none"
                            />
                            <button
                                type="submit"
                                className={`mr-3 ml-3 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-blue-500/20 ${isRTL ? 'flex-row-reverse' : ''}`}
                            >
                                <span>{t('landing.hero.button')}</span>
                                <ArrowRightIcon className={`w-5 h-5 ${isRTL ? 'rotate-180' : ''}`} />
                            </button>
                        </div>
                    </form>

                    <div className="mt-12 flex items-center justify-center gap-8 text-gray-500 text-sm">
                        <div className="flex items-center gap-2">
                            <CheckBadgeIcon className="w-5 h-5 text-blue-500" />
                            <span>No Credit Card Required</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <CheckBadgeIcon className="w-5 h-5 text-blue-500" />
                            <span>Free Tier Available</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section className="py-20 px-6 bg-[#0f172a]">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.features.title')}</h2>
                        <p className="text-gray-400">{t('landing.features.desc')}</p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        <div className="p-8 rounded-2xl bg-[#1e293b]/50 border border-white/5 hover:border-blue-500/30 transition-all group">
                            <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                <CpuChipIcon className="w-6 h-6 text-blue-400" />
                            </div>
                            <h3 className="text-xl font-bold mb-3">{t('landing.features.f1Title')}</h3>
                            <p className="text-gray-400 leading-relaxed">{t('landing.features.f1Desc')}</p>
                        </div>
                        <div className="p-8 rounded-2xl bg-[#1e293b]/50 border border-white/5 hover:border-purple-500/30 transition-all group">
                            <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                <EyeIcon className="w-6 h-6 text-purple-400" />
                            </div>
                            <h3 className="text-xl font-bold mb-3">{t('landing.features.f2Title')}</h3>
                            <p className="text-gray-400 leading-relaxed">{t('landing.features.f2Desc')}</p>
                        </div>
                        <div className="p-8 rounded-2xl bg-[#1e293b]/50 border border-white/5 hover:border-green-500/30 transition-all group">
                            <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                                <StoreIcon className="w-6 h-6 text-green-400" />
                            </div>
                            <h3 className="text-xl font-bold mb-3">{t('landing.features.f3Title')}</h3>
                            <p className="text-gray-400 leading-relaxed">{t('landing.features.f3Desc')}</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Agents Section */}
            <section className="py-20 px-6 bg-gradient-to-b from-[#0f172a] to-[#1e293b]">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-bold mb-4">{t('landing.agents.title')}</h2>
                        <p className="text-gray-400">{t('landing.agents.desc')}</p>
                    </div>

                    <div className="grid md:grid-cols-5 gap-6">
                        {[
                            { id: 'zaki', img: 'Zaki.png', roleKey: 'landing.agents.role_zaki' },
                            { id: 'mufakkir', img: 'Mufakkir.png', roleKey: 'landing.agents.role_mufakkir' },
                            { id: 'abqareeno', img: 'Abqareeno.png', roleKey: 'landing.agents.role_abqareeno' },
                            { id: 'bannaa', img: 'Bannaa.png', roleKey: 'landing.agents.role_bannaa' },
                            { id: 'munaqqih', img: 'Munaqqih.png', roleKey: 'landing.agents.role_munaqqih' }
                        ].map((agent) => (
                            <div key={agent.id} className="group relative p-4 rounded-2xl bg-[#0f172a] border border-white/5 hover:border-blue-500/30 transition-all hover:-translate-y-2">
                                <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl" />

                                <div className="relative w-full aspect-square mb-4 rounded-xl overflow-hidden bg-gradient-to-br from-gray-800 to-gray-900 border border-white/10 shadow-lg">
                                    <img
                                        src={`/images/team/${agent.img}`}
                                        alt={t(`landing.agents.name_${agent.id}`)}
                                        className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-500"
                                        onError={(e) => {
                                            // Fallback if image fails to load
                                            (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/1e293b/ffffff?text=' + agent.id[0].toUpperCase();
                                        }}
                                    />
                                </div>

                                <div className="text-center relative z-10">
                                    <h3 className="text-lg font-bold text-white mb-1 group-hover:text-blue-400 transition-colors">
                                        {t(`landing.agents.name_${agent.id}`)}
                                    </h3>
                                    <p className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-2">
                                        {t(agent.roleKey)}
                                    </p>
                                    <p className="text-xs text-gray-400 line-clamp-2">
                                        {t(`landing.agents.desc_${agent.id}`)}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Showcase Section */}
            < section className="py-20 px-6 bg-[#0f172a]" >
                <div className="max-w-7xl mx-auto">
                    <div className="flex items-center justify-between mb-12">
                        <h2 className="text-3xl font-bold">{t('landing.showcase.title')}</h2>
                        <button onClick={() => navigate('/marketplace')} className="text-blue-400 hover:text-blue-300 flex items-center gap-2">
                            <span>{t('marketplace.browseAll')}</span>
                            <ArrowRightIcon className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
                        </button>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {topProjects.map((project) => (
                            <div key={project.id} className="group relative bg-[#1e293b] rounded-2xl overflow-hidden border border-white/5 hover:border-blue-500/50 transition-all">
                                <div className="aspect-video bg-gray-800 relative overflow-hidden">
                                    {project.coverImage ? (
                                        <img
                                            src={project.coverImage}
                                            alt={project.name}
                                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                        />
                                    ) : (
                                        <div className="absolute inset-0 bg-gradient-to-t from-[#1e293b] to-transparent opacity-60" />
                                    )}
                                    <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                                        <h3 className="text-lg font-bold text-white mb-1">{project.name}</h3>
                                        <div className="flex items-center justify-between text-sm text-gray-300">
                                            <span>{project.label}</span>
                                            <div className="flex items-center gap-1 text-yellow-400">
                                                <span>★</span>
                                                <span>{project.value.toFixed(1)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section >

            {/* Developer Section */}
            < section className="py-20 px-6 border-t border-white/5 bg-[#1e293b]/30" >
                <div className="max-w-4xl mx-auto text-center">
                    <div className="w-24 h-24 mx-auto bg-gradient-to-br from-gray-700 to-gray-900 rounded-full flex items-center justify-center mb-6 border-4 border-[#0f172a] shadow-xl">
                        <UserIcon className="w-12 h-12 text-gray-400" />
                    </div>
                    <h2 className="text-3xl font-bold mb-2">{t('landing.developer.title')}</h2>
                    <h3 className="text-xl text-blue-400 mb-6">{t('landing.developer.name')}</h3>
                    <p className="text-gray-400 leading-relaxed max-w-2xl mx-auto">
                        {t('landing.developer.desc')}
                    </p>
                </div>
            </section >

            {/* Footer */}
            < footer className="py-12 border-t border-white/10 text-center text-gray-500 text-sm bg-[#0f172a]" >
                <p>&copy; {new Date().getFullYear()} AI Builder. All rights reserved.</p>
            </footer >
        </div >
    );
};

export default LandingPage;
