import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ExternalLink, Image as ImageIcon, Plus, Search, Trash2 } from 'lucide-react';
import api from '../api/axios';
import { articleState, articleUrl, errorMessage, STATE_STYLES, storageUrl } from '../utils/blog';

const FILTERS = ['all', 'published', 'scheduled', 'draft'];

export default function Blog() {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        api.get('/blog')
            .then(res => setPosts(res.data))
            .catch(err => setError(errorMessage(err, 'Failed to load articles.')))
            .finally(() => setLoading(false));
    }, []);

    const remove = async (post) => {
        if (!window.confirm(`Delete "${post.title}" permanently?`)) return;
        try {
            await api.delete(`/blog/${post.id}`);
            setPosts(prev => prev.filter(p => p.id !== post.id));
        } catch (err) {
            alert(errorMessage(err, 'Failed to delete the article.'));
        }
    };

    const query = search.trim().toLowerCase();
    const visible = posts.filter(post =>
        (filter === 'all' || articleState(post) === filter) &&
        (!query || `${post.title} ${post.category || ''}`.toLowerCase().includes(query))
    );

    if (loading) return <div className="p-10 font-black uppercase tracking-widest text-gray-400">Loading Articles...</div>;

    return (
        <div className="max-w-6xl mx-auto pt-6 lg:pt-8">
            <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-4xl font-black uppercase tracking-tighter text-gray-900">Blog</h1>
                    <p className="text-green-600 font-black uppercase text-[10px] tracking-[0.3em]">Articles on the website</p>
                </div>
                <Link to="/blog/new" className="flex items-center gap-2 bg-gray-900 text-white px-6 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg hover:bg-green-600 transition-all">
                    <Plus size={16} /> New article
                </Link>
            </header>

            {error && <p role="alert" className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold">{error}</p>}

            <div className="mb-6 flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[220px]">
                    <Search size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-300" />
                    <input
                        type="search"
                        aria-label="Search articles"
                        placeholder="Search by title or category"
                        className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <div className="flex flex-wrap gap-1 p-1.5 bg-white border border-gray-100 rounded-2xl">
                    {FILTERS.map(name => (
                        <button
                            key={name}
                            onClick={() => setFilter(name)}
                            aria-pressed={filter === name}
                            className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                                filter === name ? 'bg-green-600 text-white' : 'text-gray-400 hover:text-gray-900'
                            }`}
                        >
                            {name}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid gap-4">
                {visible.map(post => {
                    const state = articleState(post);
                    return (
                        <div key={post.id} className="bg-white p-4 sm:p-5 rounded-[2rem] border border-gray-100 shadow-sm flex flex-wrap sm:flex-nowrap items-center gap-5">
                            <div className="w-28 h-20 rounded-2xl bg-gray-50 overflow-hidden flex items-center justify-center text-gray-300 flex-shrink-0">
                                {post.cover_image_path
                                    ? <img src={storageUrl(post.cover_image_path)} alt="" className="w-full h-full object-cover" />
                                    : <ImageIcon size={22} />}
                            </div>
                            <div className="flex-1 min-w-[180px]">
                                <Link to={`/blog/${post.id}`} className="font-black text-gray-900 hover:text-green-600 transition-colors break-words">{post.title}</Link>
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    <span className={`px-3 py-1 rounded-full ${STATE_STYLES[state]}`}>{state}</span>
                                    {post.category && <span>{post.category}</span>}
                                    {state !== 'draft' && <span>{new Date(post.published_at).toLocaleDateString()}</span>}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                {state === 'published' && (
                                    <a href={articleUrl(post.slug)} target="_blank" rel="noopener noreferrer" title="View on website" aria-label={`View ${post.title} on website`} className="p-4 bg-gray-50 text-gray-500 rounded-2xl hover:bg-green-50 hover:text-green-600 transition-all">
                                        <ExternalLink size={18} />
                                    </a>
                                )}
                                <Link to={`/blog/${post.id}`} title="Edit" aria-label={`Edit ${post.title}`} className="p-4 bg-gray-50 text-gray-500 rounded-2xl hover:bg-green-50 hover:text-green-600 transition-all">
                                    <Edit3 size={18} />
                                </Link>
                                <button onClick={() => remove(post)} title="Delete" aria-label={`Delete ${post.title}`} className="p-4 bg-gray-50 text-red-400 rounded-2xl hover:bg-red-50 transition-all">
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        </div>
                    );
                })}

                {!visible.length && !error && (
                    <div className="py-20 text-center bg-white rounded-[2rem] border border-dashed border-gray-200 text-sm font-bold text-gray-400">
                        {posts.length ? 'No articles match your search.' : 'No articles yet. Write the first one.'}
                    </div>
                )}
            </div>
        </div>
    );
}
