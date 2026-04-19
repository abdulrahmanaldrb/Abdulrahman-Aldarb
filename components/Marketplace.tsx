import * as React from 'react';
import { getMarketplaceProjects, getUserProfile, getProjectsByCreatorId } from '../services/firebaseService';
import { auth } from '../firebaseConfig';
import { MarketplaceProject } from '../types';
import { LoadingSpinner, ArrowLeftIcon, FolderIcon, StarIcon, ArrowRightIcon, ArrowDownTrayIcon, CheckBadgeIcon, MagnifyingGlassIcon, PencilIcon } from './icons';
import { PROJECT_CATEGORIES } from '../constants';
import { useApp } from '../context/AppContext';
import EditProjectModal from './EditProjectModal';
interface MarketplaceProps {
    onViewProject: (project: MarketplaceProject) => void;
    onExit: () => void;
    onViewProfile: (userId: string) => void;
}

const anonymizeEmail = (email: string) => {
    if (!email) return 'anonymous';
    const [user, domain] = email.split('@');
    return `${user.substring(0, 2)}***@${domain}`;
};

type CreatorProfile = { displayName?: string; photoURL?: string; isVerified?: boolean };

const ProjectCard: React.FC<{
    project: MarketplaceProject,
    onViewProject: (p: MarketplaceProject) => void,
    onViewProfile: (id: string) => void,
    creator?: CreatorProfile,
    onEdit?: (p: MarketplaceProject) => void
}> = ({ project, onViewProject, onViewProfile, creator, onEdit }) => {
    const { t } = useApp();
    const displayName = creator?.displayName || anonymizeEmail(project.creatorEmail);
    return (
        <div
            onClick={() => onViewProject(project)}
            className="group relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 dark:border-gray-700 hover:border-blue-500/50 dark:hover:border-blue-500/50 overflow-hidden cursor-pointer flex flex-col h-full transform hover:-translate-y-1"
        >
            {/* Cover Image */}
            <div className="relative w-full aspect-video overflow-hidden bg-gray-100 dark:bg-gray-700">
                {project.coverImage ? (
                    <img
                        src={project.coverImage}
                        alt={project.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                        <FolderIcon className="w-12 h-12 text-white/50" />
                    </div>
                )}

                {/* Edit Button (if owner) */}
                {onEdit && (
                    <div className="absolute top-2 right-2 z-10">
                        <button
                            onClick={(e) => { e.stopPropagation(); onEdit(project); }}
                            className="p-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-full shadow-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400 transition-all"
                            title={t('common.edit')}
                        >
                            <PencilIcon className="w-4 h-4" />
                        </button>
                    </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
                    <button className="w-full py-2 bg-white text-gray-900 rounded-lg font-medium text-sm shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                        {t('marketplace.explore')}
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="p-5 flex flex-col flex-grow">
                <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800">
                        {project.shareData?.category || 'Uncategorized'}
                    </span>
                    <div className="flex items-center gap-1 text-xs font-medium text-yellow-500">
                        <StarIcon className="w-4 h-4 fill-current" />
                        <span>{project.averageRating?.toFixed(1) || 'New'}</span>
                    </div>
                </div>

                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {project.name}
                </h3>

                <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-4 flex-grow">
                    {project.shareData?.description || t('marketplace.noDescription')}
                </p>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700 mt-auto">
                    <button
                        onClick={(e) => { e.stopPropagation(); onViewProfile(project.creatorId); }}
                        className="flex items-center gap-2 group/author"
                    >
                        {creator?.photoURL ? (
                            <img src={creator.photoURL} alt={displayName} className="w-6 h-6 rounded-full object-cover ring-2 ring-white dark:ring-gray-800" />
                        ) : (
                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-gray-400 to-gray-600"></div>
                        )}
                        <span className="text-xs font-medium text-gray-600 dark:text-gray-300 group-hover/author:text-blue-600 dark:group-hover/author:text-blue-400 truncate max-w-[100px]">
                            {displayName}
                        </span>
                        {(project.creatorIsVerified || creator?.isVerified) && (
                            <CheckBadgeIcon className="w-3.5 h-3.5 text-blue-500" title={t('marketplace.verifiedCreator')} />
                        )}
                    </button>

                    <div className="flex items-center gap-1 text-xs text-gray-400" title={t('marketplace.downloadsTitle')}>
                        <ArrowDownTrayIcon className="w-4 h-4" />
                        <span>{project.downloads || 0}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};


const ProjectCarousel: React.FC<{
    title: string;
    projects: MarketplaceProject[];
    onViewProject: (project: MarketplaceProject) => void;
    onViewProfile: (userId: string) => void;
    creators?: Record<string, CreatorProfile | undefined>;
}> = ({ title, projects, onViewProject, onViewProfile, creators }) => {
    const scrollContainerRef = React.useRef<HTMLDivElement>(null);
    if (projects.length === 0) return null;

    const scroll = (direction: 'left' | 'right') => {
        if (scrollContainerRef.current) {
            const scrollAmount = scrollContainerRef.current.clientWidth * 0.8;
            scrollContainerRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    return (
        <div className="mb-12 animate-fade-in">
            <div className="flex justify-between items-end mb-6 px-1">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{title}</h2>
                    <div className="h-1 w-12 bg-blue-600 rounded-full"></div>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={() => scroll('left')} className="p-2 bg-white dark:bg-gray-800 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-all shadow-sm border border-gray-200 dark:border-gray-700" title={`Scroll ${title} left`}><ArrowLeftIcon className="w-5 h-5" /></button>
                    <button onClick={() => scroll('right')} className="p-2 bg-white dark:bg-gray-800 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-all shadow-sm border border-gray-200 dark:border-gray-700" title={`Scroll ${title} right`}><ArrowRightIcon className="w-5 h-5" /></button>
                </div>
            </div>
            <div ref={scrollContainerRef} className="flex gap-6 overflow-x-auto pb-8 -mx-4 px-4 scrollbar-hide snap-x snap-mandatory">
                {projects.map(project => (
                    <div key={project.id} className="flex-shrink-0 w-[320px] snap-start">
                        <ProjectCard project={project} onViewProject={onViewProject} onViewProfile={onViewProfile} creator={creators?.[project.creatorId]} />
                    </div>
                ))}
            </div>
            <style>{`.scrollbar-hide::-webkit-scrollbar { display: none; } .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }`}</style>
        </div>
    );
};


const Marketplace: React.FC<MarketplaceProps> = ({ onViewProject, onExit, onViewProfile }) => {
    const { t } = useApp();
    const [projects, setProjects] = React.useState<MarketplaceProject[]>([]);
    const [isLoading, setIsLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [searchTerm, setSearchTerm] = React.useState('');
    const [categoryFilter, setCategoryFilter] = React.useState('All');
    const [activeTab, setActiveTab] = React.useState<'discover' | 'browse' | 'my'>('discover');
    const [creators, setCreators] = React.useState<Record<string, CreatorProfile>>({});
    const [myProjects, setMyProjects] = React.useState<MarketplaceProject[]>([]);

    // Edit Project State
    const [editingProject, setEditingProject] = React.useState<MarketplaceProject | null>(null);

    React.useEffect(() => {
        const fetchProjects = async () => {
            try {
                const fetchedProjects = await getMarketplaceProjects();
                setProjects(fetchedProjects);
                const ids = Array.from(new Set(fetchedProjects.map(p => p.creatorId).filter(Boolean)));
                const entries = await Promise.all(ids.map(async id => {
                    try {
                        const prof = await getUserProfile(id);
                        return [id, { displayName: prof?.displayName || [prof?.firstName, prof?.lastName].filter(Boolean).join(' ') || '', photoURL: prof?.photoURL, isVerified: !!prof?.isVerified }] as const;
                    } catch { return [id, {}] as const; }
                }));
                setCreators(Object.fromEntries(entries));
            } catch (err) {
                setError("Failed to load marketplace projects.");
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchProjects();
    }, []);

    React.useEffect(() => {
        const uid = auth.currentUser?.uid;
        if (!uid) { setMyProjects([]); return; }
        const loadMine = async () => {
            try {
                const mine = await getProjectsByCreatorId(uid);
                setMyProjects(mine);
            } catch (e) { /* ignore */ }
        };
        loadMine();
    }, [auth.currentUser?.uid, editingProject]); // Reload when editing finishes

    const featuredProjects = React.useMemo(() => projects.filter(p => p.isFeatured), [projects]);

    const highestRated = React.useMemo(() =>
        [...projects].sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0)).slice(0, 10),
        [projects]);

    const mostRecent = React.useMemo(() =>
        [...projects].sort((a, b) => (b.approvedAt?.toMillis ? b.approvedAt.toMillis() : 0) - (a.approvedAt?.toMillis ? a.approvedAt.toMillis() : 0)).slice(0, 10),
        [projects]);

    const mostDownloaded = React.useMemo(() =>
        [...projects].sort((a, b) => (b.downloads || 0) - (a.downloads || 0)).slice(0, 10),
        [projects]);

    const filteredProjects = React.useMemo(() => {
        return projects.filter(p => {
            const matchesCategory = categoryFilter === 'All' || p.shareData?.category === categoryFilter;
            const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                p.shareData?.description.toLowerCase().includes(searchTerm.toLowerCase());
            return matchesCategory && matchesSearch;
        });
    }, [projects, searchTerm, categoryFilter]);

    return (
        <div className="bg-gray-50 dark:bg-gray-900 min-h-screen text-gray-900 dark:text-white flex flex-col font-sans">
            {/* Header */}
            <header className="glass sticky top-0 z-30 border-b border-gray-200/50 dark:border-gray-700/50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={onExit}
                            className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 transition-colors"
                            title={t('marketplace.backToEditor')}
                        >
                            <ArrowLeftIcon className="w-5 h-5" />
                        </button>
                        <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">
                            {t('marketplace.title')}
                        </h1>
                    </div>

                    <div className="flex items-center bg-gray-100/50 dark:bg-gray-800/50 p-1 rounded-xl backdrop-blur-sm">
                        {(['discover', 'browse', 'my'] as const).map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeTab === tab
                                    ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                            >
                                {t(`marketplace.${tab === 'my' ? 'myStore' : tab === 'browse' ? 'browseAll' : tab}`)}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center h-64 gap-4">
                        <LoadingSpinner className="w-10 h-10 text-blue-600" />
                        <p className="text-gray-500 animate-pulse">{t('common.loading')}</p>
                    </div>
                ) : error ? (
                    <div className="text-center text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/20 p-6 rounded-xl border border-red-100 dark:border-red-800">
                        <p className="font-medium">{error}</p>
                    </div>
                ) : (
                    <>
                        {activeTab === 'discover' && (
                            <div className="space-y-4">
                                <ProjectCarousel title={t('marketplace.featured')} projects={featuredProjects} onViewProject={onViewProject} onViewProfile={onViewProfile} creators={creators} />
                                <ProjectCarousel title={t('marketplace.highestRated')} projects={highestRated} onViewProject={onViewProject} onViewProfile={onViewProfile} creators={creators} />
                                <ProjectCarousel title={t('marketplace.mostDownloaded')} projects={mostDownloaded} onViewProject={onViewProject} onViewProfile={onViewProfile} creators={creators} />
                                <ProjectCarousel title={t('marketplace.mostRecent')} projects={mostRecent} onViewProject={onViewProject} onViewProfile={onViewProfile} creators={creators} />
                            </div>
                        )}

                        {activeTab === 'my' && (
                            <div className="animate-fade-in">
                                <div className="flex items-center justify-between mb-8">
                                    <h2 className="text-3xl font-bold text-gray-900 dark:text-white">{t('marketplace.myPublished')}</h2>
                                    <button onClick={() => setActiveTab('browse')} className="text-blue-600 hover:underline text-sm">
                                        {t('marketplace.browseAll')}
                                    </button>
                                </div>

                                {!auth.currentUser ? (
                                    <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700">
                                        <p className="text-gray-500 mb-4">{t('marketplace.loginToSee')}</p>
                                    </div>
                                ) : myProjects.length === 0 ? (
                                    <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700">
                                        <FolderIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                        <p className="text-gray-500 text-lg">{t('marketplace.noPublished')}</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                                        {myProjects.map(project => (
                                            <ProjectCard
                                                key={project.id}
                                                project={project}
                                                onViewProject={onViewProject}
                                                onViewProfile={onViewProfile}
                                                creator={creators[project.creatorId]}
                                                onEdit={setEditingProject}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'browse' && (
                            <div className="animate-fade-in">
                                <div className="mb-8 space-y-6">
                                    <div className="text-center max-w-2xl mx-auto">
                                        <h2 className="text-3xl font-bold mb-4">{t('marketplace.allProjects')}</h2>
                                        <p className="text-gray-500 dark:text-gray-400">
                                            Explore thousands of projects created by the community.
                                        </p>
                                    </div>

                                    <div className="flex flex-col md:flex-row gap-4 max-w-4xl mx-auto">
                                        <div className="flex-grow relative group">
                                            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                                            <input
                                                type="text"
                                                placeholder={t('marketplace.searchPlaceholder')}
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                className="w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl pl-10 pr-4 py-3 shadow-sm border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                            />
                                        </div>
                                        <div className="relative min-w-[200px]">
                                            <select
                                                value={categoryFilter}
                                                onChange={(e) => setCategoryFilter(e.target.value)}
                                                className="w-full bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl px-4 py-3 shadow-sm border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none cursor-pointer transition-all"
                                            >
                                                <option value="All">{t('marketplace.allCategories')}</option>
                                                {PROJECT_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                            </select>
                                            <ArrowDownTrayIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none transform rotate-0" />
                                        </div>
                                    </div>
                                </div>

                                {filteredProjects.length === 0 ? (
                                    <div className="text-center py-20">
                                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-800 mb-4">
                                            <MagnifyingGlassIcon className="w-8 h-8 text-gray-400" />
                                        </div>
                                        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">{t('marketplace.noResults')}</h3>
                                        <p className="text-gray-500">{t('marketplace.tryDifferentSearch')}</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                                        {filteredProjects.map(project => (
                                            <ProjectCard key={project.id} project={project} onViewProject={onViewProject} onViewProfile={onViewProfile} creator={creators[project.creatorId]} />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </main>

            {/* Edit Project Modal */}
            {editingProject && (
                <EditProjectModal
                    isOpen={!!editingProject}
                    onClose={() => setEditingProject(null)}
                    project={editingProject}
                    onUpdate={() => {
                        // Refresh logic is handled by useEffect dependency on editingProject
                        setEditingProject(null);
                    }}
                    showToast={(msg) => alert(msg)} // Simple alert for now, could be improved
                />
            )}
        </div>
    );
};

export default Marketplace;