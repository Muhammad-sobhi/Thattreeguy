import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, Loader2, Trash2, Upload } from 'lucide-react';
import api from '../api/axios';
import ArticleEditor from '../components/ArticleEditor';
import { articleState, articleUrl, errorMessage, STATE_STYLES, storageUrl } from '../utils/blog';

const MAX_IMAGE_MB = 5;

const EMPTY = {
    title: '', slug: '', category: '', excerpt: '', cover_image_path: '', cover_image_alt: '',
    meta_title: '', meta_description: '', status: 'draft', published_at: '',
};

const INPUT = 'w-full p-4 bg-gray-50 rounded-2xl border-none text-sm font-bold outline-none focus:ring-2 focus:ring-green-500';

// "2026-05-01T13:00:00Z" -> the same moment as a <input type="datetime-local"> value.
const toLocalInput = (iso) => {
    if (!iso) return '';
    const date = new Date(iso);
    return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const toForm = (post) => Object.fromEntries(Object.keys(EMPTY).map(key => [
    key, key === 'published_at' ? toLocalInput(post[key]) : post[key] ?? '',
]));

function Field({ label, hint, children }) {
    return (
        <label className="block">
            <span className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2 px-1">{label}</span>
            {children}
            {hint && <span className="block mt-2 px-1 text-xs text-gray-400">{hint}</span>}
        </label>
    );
}

export default function BlogPostForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isNew = id === 'new';

    const [post, setPost] = useState(null); // last saved version; null while loading
    const [form, setForm] = useState(EMPTY);
    const [categories, setCategories] = useState([]);
    const [saving, setSaving] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const contentRef = useRef(null);
    const loadedId = useRef(null);

    useEffect(() => {
        api.get('/blog')
            .then(res => setCategories([...new Set(res.data.map(p => p.category).filter(Boolean))].sort()))
            .catch(() => {}); // only used for suggestions
    }, []);

    useEffect(() => {
        // A new article gets its id in the address after the first save; it is already on screen.
        if (loadedId.current === id) return;
        let ignore = false;
        const load = isNew ? Promise.resolve({ data: {} }) : api.get(`/blog/${id}`);
        load.then(({ data }) => {
            if (ignore) return;
            loadedId.current = id;
            contentRef.current = data.content?.content ? data.content : null;
            setForm(toForm(data));
            setPost(data);
        }).catch(err => !ignore && setError(errorMessage(err, 'Failed to load the article.')));
        return () => { ignore = true; };
    }, [id, isNew]);

    useEffect(() => {
        if (!dirty) return;
        const warn = (e) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    const touch = () => { setDirty(true); setNotice(''); };
    const set = (key) => (e) => { setForm(f => ({ ...f, [key]: e.target.value })); touch(); };

    const uploadImage = async (file) => {
        setError('');
        if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
            setError(`Images can be up to ${MAX_IMAGE_MB}MB.`);
            return null;
        }
        const data = new FormData();
        data.append('image', file);
        try {
            const res = await api.post('/blog/images', data, { headers: { 'Content-Type': 'multipart/form-data' } });
            return res.data.path;
        } catch (err) {
            setError(errorMessage(err, 'Image upload failed. Please try again.'));
            return null;
        }
    };

    const handleCover = async (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        setUploadingCover(true);
        const path = await uploadImage(file);
        setUploadingCover(false);
        if (path) {
            setForm(f => ({ ...f, cover_image_path: path }));
            touch();
        }
    };

    const save = async (status) => {
        setSaving(true);
        setError('');
        setNotice('');
        const payload = {
            ...form,
            status,
            published_at: form.published_at ? new Date(form.published_at).toISOString() : null,
            // A string, so the server doesn't trim the spaces inside the document.
            content: contentRef.current ? JSON.stringify(contentRef.current) : null,
        };
        try {
            const { data } = isNew ? await api.post('/blog', payload) : await api.put(`/blog/${id}`, payload);
            setDirty(false);
            setForm(toForm(data));
            setPost(data);
            setNotice({ draft: 'Draft saved.', scheduled: 'Article scheduled.', published: 'Article is live. It can take a minute to appear on the website.' }[articleState(data)]);
            loadedId.current = String(data.id);
            if (isNew) navigate(`/blog/${data.id}`, { replace: true });
        } catch (err) {
            setError(errorMessage(err, 'Failed to save the article.'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } finally {
            setSaving(false);
        }
    };

    if (!post) {
        return error
            ? <p role="alert" className="p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold">{error}</p>
            : <div className="p-10 font-black uppercase tracking-widest text-gray-400">Loading Article...</div>;
    }

    const state = articleState(post);
    const isPublic = post.status === 'published';
    const willSchedule = form.published_at && new Date(form.published_at) > new Date();
    const busy = saving || uploadingCover;

    return (
        <div className="max-w-6xl mx-auto pt-6 lg:pt-8">
            <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Link to="/blog" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-900 mb-3">
                        <ArrowLeft size={14} /> All articles
                    </Link>
                    <div className="flex items-center gap-4">
                        <h1 className="text-3xl font-black uppercase tracking-tighter text-gray-900">{isNew ? 'New article' : 'Edit article'}</h1>
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${STATE_STYLES[state]}`}>{state}</span>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {state === 'published' && (
                        <a href={articleUrl(post.slug)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-5 py-4 text-gray-500 hover:text-green-600 font-black uppercase text-xs tracking-widest">
                            <ExternalLink size={16} /> View
                        </a>
                    )}
                    <button type="button" disabled={busy} onClick={() => save('draft')} className="px-6 py-4 bg-white border border-gray-200 text-gray-600 rounded-2xl font-black uppercase text-xs tracking-widest hover:border-gray-400 transition-all disabled:opacity-50">
                        {isPublic ? 'Move to drafts' : 'Save draft'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => save('published')} className="flex items-center gap-2 px-6 py-4 bg-green-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-lg shadow-green-100 hover:bg-green-700 transition-all disabled:opacity-50">
                        {saving && <Loader2 size={16} className="animate-spin" />}
                        {isPublic ? 'Update' : willSchedule ? 'Schedule' : 'Publish'}
                    </button>
                </div>
            </header>

            {error && <p role="alert" className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl text-sm font-bold">{error}</p>}
            {notice && <p role="status" className="mb-6 p-4 bg-green-50 text-green-700 rounded-2xl text-sm font-bold flex items-center gap-2"><CheckCircle2 size={18} /> {notice}</p>}

            <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
                <div className="space-y-6 min-w-0">
                    <input
                        aria-label="Title"
                        placeholder="Article title"
                        maxLength={180}
                        className="w-full px-8 py-6 bg-white border border-gray-100 rounded-[2rem] text-2xl font-black tracking-tight outline-none focus:ring-2 focus:ring-green-500"
                        value={form.title}
                        onChange={set('title')}
                    />
                    <ArticleEditor
                        key={post.id ?? 'new'}
                        initialContent={contentRef.current}
                        onChange={(content) => { contentRef.current = content; touch(); }}
                        uploadImage={uploadImage}
                    />
                </div>

                <aside className="space-y-6">
                    <section className="bg-white p-6 rounded-[2rem] border border-gray-100 space-y-5">
                        <div>
                            <span className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2 px-1">Cover image</span>
                            <div className="relative aspect-[16/9] bg-gray-50 border-2 border-dashed border-gray-200 rounded-2xl overflow-hidden flex flex-col items-center justify-center text-gray-400 hover:border-green-300 focus-within:border-green-500 transition-all">
                                {form.cover_image_path
                                    ? <img src={storageUrl(form.cover_image_path)} alt="" className="absolute inset-0 w-full h-full object-cover" />
                                    : <><Upload size={20} /><span className="mt-2 text-[10px] font-black uppercase">JPG, PNG or WebP, up to {MAX_IMAGE_MB}MB</span></>}
                                {uploadingCover && <span className="absolute inset-0 bg-white/80 flex items-center justify-center"><Loader2 className="animate-spin text-green-600" /></span>}
                                <input type="file" aria-label="Cover image" accept="image/jpeg,image/png,image/webp,image/gif" className="absolute inset-0 opacity-0 cursor-pointer" disabled={busy} onChange={handleCover} />
                            </div>
                            {form.cover_image_path && (
                                <button type="button" onClick={() => { setForm(f => ({ ...f, cover_image_path: '' })); touch(); }} className="mt-2 flex items-center gap-1 px-1 text-xs font-bold text-red-400 hover:text-red-600">
                                    <Trash2 size={12} /> Remove cover
                                </button>
                            )}
                        </div>
                        {form.cover_image_path && (
                            <Field label="Cover description" hint="Read by Google and screen readers.">
                                <input className={INPUT} maxLength={190} value={form.cover_image_alt} onChange={set('cover_image_alt')} />
                            </Field>
                        )}
                        <Field label="Category">
                            <input className={INPUT} maxLength={60} list="blog-categories" placeholder="e.g. Tree Care" value={form.category} onChange={set('category')} />
                            <datalist id="blog-categories">{categories.map(name => <option key={name} value={name} />)}</datalist>
                        </Field>
                        <Field label="Short introduction" hint="Shown on the article card. Left empty, it is taken from the article.">
                            <textarea className={`${INPUT} min-h-[100px]`} maxLength={500} value={form.excerpt} onChange={set('excerpt')} />
                        </Field>
                        <Field label="Publish date" hint="Leave empty to publish right away, or pick a future date to schedule.">
                            <input type="datetime-local" className={INPUT} value={form.published_at} onChange={set('published_at')} />
                        </Field>
                    </section>

                    <section className="bg-white p-6 rounded-[2rem] border border-gray-100 space-y-5">
                        <h2 className="text-sm font-black uppercase tracking-tight">Google &amp; sharing</h2>
                        <Field label="Link" hint={isPublic ? 'Changing this breaks links people already shared.' : 'Created from the title when left empty.'}>
                            <input className={INPUT} maxLength={190} placeholder="when-to-trim-your-trees" value={form.slug} onChange={set('slug')} />
                        </Field>
                        <Field label="Google title" hint="Left empty, the article title is used.">
                            <input className={INPUT} maxLength={190} value={form.meta_title} onChange={set('meta_title')} />
                        </Field>
                        <Field label="Google description" hint="Left empty, the short introduction is used.">
                            <textarea className={`${INPUT} min-h-[90px]`} maxLength={300} value={form.meta_description} onChange={set('meta_description')} />
                        </Field>
                    </section>
                </aside>
            </div>
        </div>
    );
}
