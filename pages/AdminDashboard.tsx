import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { LogOutIcon, SparklesIcon, UserIcon, FolderIcon, StopIcon } from '../components/icons';
import { logOut } from '../services/authService';

const AdminDashboard: React.FC = () => {
    const { t, setUser, setIsAdmin } = useApp();
    const navigate = useNavigate();
    const [currentTime, setCurrentTime] = useState(new Date());
    const [terminalLogs, setTerminalLogs] = useState<string[]>([
        "> SYSTEM INITIALIZED...",
        "> AI CORE: ONLINE",
        "> CONNECTING TO GEMINI 2.5 FLASH...",
        "> CONNECTION ESTABLISHED (14ms)",
    ]);

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Fake terminal activity
    useEffect(() => {
        const interval = setInterval(() => {
            const actions = [
                "Optimizing neural pathways...",
                "Project AX-99 generated successfully.",
                "Analyzing user intent...",
                "Frontend compilation: 98% complete.",
                "Security scan: CLEAR",
                "Receiving data chunk from [Bannaa]...",
                "Refining styles with Tailwind CSS...",
            ];
            const randomLog = `> ${actions[Math.floor(Math.random() * actions.length)]}`;
            setTerminalLogs(prev => [...prev.slice(-8), randomLog]);
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    const handleLogout = async () => {
        await logOut();
        setUser(null);
        setIsAdmin(false);
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-[#050b14] text-gray-100 font-sans overflow-hidden relative">
            {/* Animated Background */}
            <div className="absolute inset-0 bg-grid-pattern opacity-20 pointer-events-none"></div>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0f172a]/50 to-[#050b14] pointer-events-none"></div>

            {/* Main Grid Layout */}
            <div className="relative z-10 flex h-screen">

                {/* 1. Sidebar - 'The Dock' */}
                <aside className="w-20 lg:w-64 glass-panel-future border-r border-white/5 flex flex-col justify-between m-4 rounded-3xl animate-slide-up">
                    <div>
                        <div className="p-6 flex items-center justify-center lg:justify-start gap-3 border-b border-white/5">
                            <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-400/30 shadow-[0_0_15px_rgba(99,102,241,0.5)]">
                                <SparklesIcon className="w-6 h-6 text-indigo-400" />
                            </div>
                            <h1 className="hidden lg:block text-2xl font-bold text-holo tracking-wider">NEXUS</h1>
                        </div>

                        <nav className="mt-8 px-4 space-y-4">
                            {['Dashboard', 'Users', 'Brain', 'Settings'].map((item, idx) => (
                                <button key={item} className={`w-full flex items-center gap-4 p-3 rounded-xl transition-all duration-300 group hover:bg-white/5 ${idx === 0 ? 'bg-indigo-600/20 border border-indigo-500/30' : ''}`}>
                                    <div className={`p-2 rounded-lg ${idx === 0 ? 'text-indigo-400' : 'text-gray-400'} group-hover:text-white group-hover:bg-white/10 transition-colors`}>
                                        {idx === 0 ? <SparklesIcon className="w-5 h-5" /> : idx === 1 ? <UserIcon className="w-5 h-5" /> : idx === 2 ? <FolderIcon className="w-5 h-5" /> : <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                                    </div>
                                    <span className={`hidden lg:block font-medium ${idx === 0 ? 'text-white text-glow' : 'text-gray-400 group-hover:text-gray-200'}`}>{item}</span>
                                    {idx === 0 && <div className="hidden lg:block ml-auto w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_10px_#4ade80]" />}
                                </button>
                            ))}
                        </nav>
                    </div>

                    <div className="p-4 border-t border-white/5">
                        <button onClick={handleLogout} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-all">
                            <LogOutIcon className="w-5 h-5" />
                            <span className="hidden lg:block">Disengage</span>
                        </button>
                    </div>
                </aside>

                {/* 2. Main Dashboard Area */}
                <main className="flex-1 p-6 overflow-y-auto scrollbar-cyber">

                    {/* Top Bar */}
                    <div className="flex justify-between items-end mb-8 animate-fade-in">
                        <div>
                            <div className="text-xs text-indigo-400 font-mono mb-1 tracking-widest uppercase">System Overview</div>
                            <h2 className="text-4xl font-bold text-white tracking-tight">Command Center</h2>
                        </div>
                        <div className="flex items-center gap-6">
                            <div className="text-right hidden md:block">
                                <div className="text-2xl font-mono font-bold text-white">{currentTime.toLocaleTimeString()}</div>
                                <div className="text-xs text-gray-500 uppercase tracking-widest">{currentTime.toLocaleDateString()}</div>
                            </div>
                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 p-[2px]">
                                <div className="w-full h-full rounded-full bg-gray-900 flex items-center justify-center">
                                    <span className="font-bold text-white">AD</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                        {[
                            { label: 'Total Projects', val: '856', change: '+12%', color: 'text-blue-400', icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
                            { label: 'Active Users', val: '1,234', change: '+5.4%', color: 'text-green-400', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
                            { label: 'AI Requests/Hr', val: '4.2k', change: '+18%', color: 'text-purple-400', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
                            { label: 'Server Load', val: '34%', change: '-2%', color: 'text-yellow-400', icon: 'M5 12h14M12 5l7 7-7 7' },
                        ].map((stat, idx) => (
                            <div key={idx} className="glass-panel-future p-6 relative overflow-hidden group hover:-translate-y-1 transition-transform duration-300">
                                <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity ${stat.color}`}>
                                    <svg className="w-16 h-16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={stat.icon} /></svg>
                                </div>
                                <div className="text-gray-400 text-sm font-medium mb-1">{stat.label}</div>
                                <div className="text-3xl font-bold text-white mb-2 tracking-tight group-hover:text-glow transition-all">{stat.val}</div>
                                <div className={`text-xs font-mono flex items-center gap-1 ${stat.change.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>
                                    {stat.change} <span className="text-gray-500">vs last hour</span>
                                </div>
                                <div className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-transparent via-current to-transparent opacity-50 w-full" style={{ color: stat.color.replace('text-', '') }} />
                            </div>
                        ))}
                    </div>

                    {/* Middle Section: Live Chart & Terminal */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

                        {/* 1. Holographic Chart (Mock using SVG) */}
                        <div className="lg:col-span-2 glass-panel-future p-6 flex flex-col min-h-[300px]">
                            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                                Traffic Analysis
                            </h3>
                            <div className="flex-1 relative flex items-end gap-1 overflow-hidden opacity-80">
                                {/* Auto-generated bars */}
                                {Array.from({ length: 40 }).map((_, i) => {
                                    const height = Math.max(10, Math.random() * 100);
                                    return (
                                        <div
                                            key={i}
                                            className="flex-1 bg-gradient-to-t from-blue-600/20 to-blue-400/60 hover:from-purple-600/40 hover:to-purple-400/80 transition-all duration-300 rounded-t-sm"
                                            style={{ height: `${height}%`, animation: `pulse-slow ${2 + Math.random()}s infinite` }}
                                        ></div>
                                    )
                                })}
                                {/* Line Overlay */}
                                <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                                    <path d="M0,100 C100,50 200,80 300,40 S500,60 600,20" stroke="#a855f7" strokeWidth="2" fill="none" filter="drop-shadow(0 0 8px #a855f7)" className="animate-float" />
                                </svg>
                            </div>
                        </div>

                        {/* 2. Live Terminal */}
                        <div className="glass-panel-future p-6 font-mono text-sm flex flex-col">
                            <h3 className="text-gray-400 uppercase tracking-widest text-xs mb-4 border-b border-white/10 pb-2">System Logs</h3>
                            <div className="flex-1 overflow-hidden relative">
                                <div className="absolute inset-0 flex flex-col justify-end space-y-2">
                                    {terminalLogs.map((log, i) => (
                                        <div key={i} className="text-green-400/80 animate-fade-in truncate">
                                            {log}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-white/5 flex items-center gap-2">
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-ping"></div>
                                <span className="text-xs text-gray-500">Listening for events...</span>
                            </div>
                        </div>
                    </div>

                    {/* Bottom: AI Agents Nexus */}
                    <div className="glass-panel-future p-8 relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-r from-indigo-900/20 to-purple-900/20 pointer-events-none"></div>
                        <h3 className="text-xl font-bold text-white mb-6 relative z-10 flex items-center gap-2">
                            <SparklesIcon className="w-5 h-5 text-yellow-400" />
                            AI Collaborative Core (Active)
                        </h3>

                        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 relative z-10">
                            {[
                                { name: '[Zaki]', role: 'CEO', color: 'border-blue-500', status: 'Strategizing', delay: '0ms' },
                                { name: '[Mufakkir]', role: 'CPO', color: 'border-purple-500', status: 'Designing', delay: '100ms' },
                                { name: '[Abqareeno]', role: 'CTO', color: 'border-green-500', status: 'Architecting', delay: '200ms' },
                                { name: '[Bannaa]', role: 'DEV', color: 'border-indigo-500', status: 'Coding', delay: '300ms' },
                                { name: '[Munaqqih]', role: 'QA', color: 'border-red-500', status: 'Testing', delay: '400ms' },
                            ].map((agent) => (
                                <div key={agent.name} className="flex flex-col items-center group cursor-pointer animate-slide-up" style={{ animationDelay: agent.delay }}>
                                    <div className={`relative w-20 h-20 rounded-full border-2 ${agent.color} p-1 mb-3 transition-transform duration-300 group-hover:scale-110 shadow-[0_0_20px_rgba(0,0,0,0.5)]`}>
                                        <img
                                            src={`/images/team/${agent.name.replace('[', '').replace(']', '')}.png`}
                                            alt={agent.name}
                                            className="w-full h-full rounded-full object-cover filter brightness-90 group-hover:brightness-110 transition-all"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${agent.name}&background=random&color=fff&size=128`;
                                            }}
                                        />
                                        <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-gray-900 rounded-full flex items-center justify-center border border-gray-700">
                                            <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                                        </div>
                                    </div>
                                    <div className="text-lg font-bold text-white group-hover:text-glow transition-all">{agent.name}</div>
                                    <div className="text-xs text-gray-500 uppercase tracking-widest mb-1">{agent.role}</div>
                                    <div className="text-xs text-indigo-400 bg-indigo-900/30 px-2 py-1 rounded-full border border-indigo-500/20">
                                        {agent.status}...
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                </main>
            </div>
        </div>
    );
};

export default AdminDashboard;
