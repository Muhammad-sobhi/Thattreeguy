import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';
import OutreachComposer from './OutreachComposer';
import OutreachCampaigns from './OutreachCampaigns';
import {
    Mail, Phone, Trash2, Globe, MapPin, Upload, Download, Loader2,
    RotateCcw, Search, FileSpreadsheet, ChevronLeft, ChevronRight, Link2,
    CheckCircle2, Send, Users, Megaphone, Sparkles, BookOpen, Square, AlertCircle
} from 'lucide-react';

const STATUSES = [
    { key: '',          label: 'All' },
    { key: 'found',     label: 'Email Found' },
    { key: 'no_email',  label: 'No Email' },
    { key: 'duplicate', label: 'Already Known' },
    { key: 'blocked',   label: 'Not Allowed' },
    { key: 'failed',    label: 'Failed' },
    { key: 'pending',   label: 'Checking' },
];

const STATUS_STYLES = {
    found:     'bg-green-50 text-green-700',
    no_email:  'bg-orange-50 text-orange-500',
    duplicate: 'bg-gray-100 text-gray-500',
    failed:    'bg-red-50 text-red-500',
    blocked:   'bg-yellow-50 text-yellow-700',
    pending:   'bg-blue-50 text-blue-500',
};

// "/contact" on the company's own site, or "directory.com/profile/B123" when found in a directory.
const foundOn = (p) => {
    try {
        const url = new URL(p.source_url);
        const host = url.hostname.replace(/^www\./, '');
        if (p.domain && host === p.domain) return url.pathname === '/' ? 'home page' : url.pathname;
        return host + (url.pathname === '/' ? '' : url.pathname);
    } catch { return 'source page'; }
};

export default function ProspectsTab() {
    const [prospects, setProspects] = useState([]);
    const [counts, setCounts] = useState({});
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [imports, setImports] = useState([]);
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [notice, setNotice] = useState(null);
    const [view, setView] = useState('contacts');
    const [selectedIds, setSelectedIds] = useState([]);
    const [composer, setComposer] = useState(null);
    const [openCampaignId, setOpenCampaignId] = useState(null);
    const [category, setCategory] = useState('');
    const [ai, setAi] = useState({ enabled: false, categories: {}, unclassified: 0 });
    const [classifying, setClassifying] = useState(false);
    const [directoryUrl, setDirectoryUrl] = useState('');
    const [reading, setReading] = useState(false);
    const fileInputRef = useRef(null);

    const activeImports = imports.filter(i => ['processing', 'discovering'].includes(i.status));
    // Directory links that could not be read in the last day, with the reason.
    const failedImports = imports.filter(i => i.status === 'failed' && i.type === 'directory' && Date.now() - new Date(i.created_at) < 86400000);

    const fetchProspects = useCallback(async () => {
        try {
            const res = await api.get('/marketing/prospects', { params: { status: status || undefined, category: category || undefined, search: search || undefined, page } });
            setProspects(res.data.data);
            setMeta(res.data.meta);
            setCounts(res.data.counts || {});
            if (res.data.ai) setAi(res.data.ai);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [status, category, search, page]);

    const handleClassify = async () => {
        setClassifying(true); setNotice(null);
        try {
            const res = await api.post('/marketing/prospects/classify');
            setNotice({ type: 'success', text: res.data.message + '. Types appear as they are ready.' });
            setTimeout(fetchProspects, 15000);
        } catch (err) {
            setNotice({ type: 'error', text: err.response?.data?.message || 'Could not start AI sorting' });
        } finally { setClassifying(false); }
    };

    const fetchImports = useCallback(async () => {
        try {
            const res = await api.get('/marketing/prospects/imports');
            setImports(res.data);
        } catch (err) { console.error(err); }
    }, []);

    useEffect(() => { fetchImports(); }, [fetchImports]);

    // Debounce typing in the search box
    useEffect(() => {
        const t = setTimeout(fetchProspects, search ? 350 : 0);
        return () => clearTimeout(t);
    }, [fetchProspects, search]);

    // While websites are being checked, refresh progress and results every few seconds
    useEffect(() => {
        if (activeImports.length === 0) return;
        const t = setInterval(() => { fetchImports(); fetchProspects(); }, 3000);
        return () => clearInterval(t);
    }, [activeImports.length, fetchImports, fetchProspects]);

    const handleUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true); setNotice(null);
        try {
            const fd = new FormData();
            fd.append('file', file);
            const res = await api.post('/marketing/prospects/import', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            const invalid = res.data.invalid ? ` • ${res.data.invalid} rows had no valid website` : '';
            setNotice({ type: 'success', text: res.data.message + invalid });
            setStatus(''); setPage(1);
            fetchImports(); fetchProspects();
        } catch (err) {
            const errors = err.response?.data?.errors;
            setNotice({ type: 'error', text: errors ? Object.values(errors).flat()[0] : (err.response?.data?.message || 'Upload failed') });
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleReadDirectory = async (e) => {
        e.preventDefault();
        if (!directoryUrl.trim()) return;
        setReading(true); setNotice(null);
        try {
            const res = await api.post('/marketing/prospects/import-directory', { url: directoryUrl.trim() });
            setNotice({ type: 'success', text: res.data.message });
            setDirectoryUrl(''); setStatus(''); setPage(1);
            fetchImports();
        } catch (err) {
            const errors = err.response?.data?.errors;
            setNotice({ type: 'error', text: errors ? Object.values(errors).flat()[0] : (err.response?.data?.message || 'Could not read this link') });
        } finally { setReading(false); }
    };

    const handleStopImport = async (id) => {
        await api.post(`/marketing/prospects/imports/${id}/stop`);
        fetchImports();
    };

    const handleRetry = async (id) => {
        try {
            await api.post(`/marketing/prospects/${id}/retry`);
        } catch (err) {
            setNotice({ type: 'error', text: err.response?.data?.message || 'Could not check again' });
            return;
        }
        setProspects(prev => prev.map(p => p.id === id ? { ...p, status: 'pending', error: null } : p));
        setTimeout(fetchProspects, 8000);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Remove this prospect?')) return;
        await api.delete(`/marketing/prospects/${id}`);
        fetchProspects();
    };

    const handleExport = async () => {
        setExporting(true);
        try {
            const res = await api.get('/marketing/prospects/export', {
                params: { status: status || undefined, category: category || undefined, search: search || undefined },
                responseType: 'blob',
            });
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `prospects-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (err) { console.error(err); }
        finally { setExporting(false); }
    };

    const totalCount = Object.values(counts).reduce((sum, n) => sum + Number(n), 0);

    const canEmail = (p) => p.status === 'found' && p.email && !p.last_contacted_at;
    const toggleSelect = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    const selectPage = () => setSelectedIds(prev => [...new Set([...prev, ...prospects.filter(canEmail).map(p => p.id)])]);
    const onCampaignCreated = (data) => {
        setComposer(null);
        setSelectedIds([]);
        setOpenCampaignId(data.campaign.id);
        setView('campaigns');
    };

    const subTabs = (
        <div className="flex gap-2">
            {[['contacts', 'Contacts', <Users size={13}/>], ['campaigns', 'Campaigns', <Megaphone size={13}/>]].map(([key, label, icon]) => (
                <button key={key} onClick={() => setView(key)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${view === key ? 'bg-gray-900 text-white' : 'bg-white border border-gray-100 text-gray-400 hover:text-gray-700'}`}>
                    {icon}{label}
                </button>
            ))}
        </div>
    );

    if (view === 'campaigns') {
        return (
            <div className="space-y-4">
                {subTabs}
                <OutreachCampaigns openCampaignId={openCampaignId} onOpened={() => setOpenCampaignId(null)}/>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {subTabs}

            {/* UPLOAD */}
            <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-6 flex flex-col md:flex-row md:items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center shrink-0">
                    <FileSpreadsheet size={22}/>
                </div>
                <div className="flex-1">
                    <p className="font-black text-gray-900">Find business contacts from websites</p>
                    <p className="text-xs text-gray-400 mt-1">Upload an Excel (.xlsx) or CSV file with website links. An optional "Company" column keeps your own names. Up to 2,000 rows per file.</p>
                </div>
                <input type="file" ref={fileInputRef} accept=".xlsx,.csv" onChange={handleUpload} className="hidden"/>
                <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-green-700 transition-all shadow-lg disabled:opacity-60">
                    {uploading ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16}/>}
                    {uploading ? 'Uploading...' : 'Upload File'}
                </button>
            </div>

            {/* DIRECTORY LINK */}
            <form onSubmit={handleReadDirectory} className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-6 flex flex-col gap-4">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <BookOpen size={22}/>
                    </div>
                    <div className="flex-1">
                        <p className="font-black text-gray-900">Find companies from a directory link</p>
                        <p className="text-xs text-gray-400 mt-1">Paste a link to a public business directory (search results or member list). Every page is read, closed or inactive companies are skipped, and only contacts the directory publishes are kept. Sites that block bots or ask not to be used for marketing are not read.</p>
                    </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                        <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300"/>
                        <input type="url" value={directoryUrl} onChange={e => setDirectoryUrl(e.target.value)} placeholder="https://directory-website.com/members?page=1"
                            className="w-full pl-9 pr-3 py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-medium outline-none focus:border-blue-400"/>
                    </div>
                    <button type="submit" disabled={reading || !directoryUrl.trim()}
                        className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg disabled:opacity-50">
                        {reading ? <Loader2 size={16} className="animate-spin"/> : <Search size={16}/>}
                        {reading ? 'Starting...' : 'Read Link'}
                    </button>
                </div>
            </form>

            {failedImports.map(imp => (
                <div key={imp.id} className="flex items-start gap-2 px-5 py-3 rounded-2xl text-xs font-bold bg-red-50 text-red-600">
                    <AlertCircle size={14} className="shrink-0 mt-0.5"/>
                    <span className="break-all">Could not read {imp.source_url}: {imp.error}</span>
                </div>
            ))}

            {notice && (
                <div className={`px-5 py-3 rounded-2xl text-xs font-bold ${notice.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                    {notice.text}
                </div>
            )}

            {/* PROGRESS */}
            {activeImports.map(imp => {
                const pct = imp.total_rows ? Math.round((imp.processed_rows / imp.total_rows) * 100) : 0;
                const isDirectory = imp.type === 'directory';
                const label = imp.status === 'discovering'
                    ? `Reading directory pages (${imp.pages_read} read)`
                    : isDirectory ? 'Checking companies' : 'Checking websites';
                return (
                    <div key={imp.id} className="bg-white rounded-2xl border border-gray-100 p-4 space-y-2">
                        <div className="flex justify-between items-center gap-3 text-[10px] font-black uppercase tracking-widest">
                            <span className="text-gray-500 flex items-center gap-2 truncate">
                                <Loader2 size={12} className="animate-spin text-green-600 shrink-0"/>{label} • {imp.file_name}
                            </span>
                            <span className="flex items-center gap-3 shrink-0">
                                <span className="text-green-600">{imp.processed_rows} / {imp.total_rows}</span>
                                {imp.status === 'discovering' && (
                                    <button onClick={() => handleStopImport(imp.id)} title="Stop reading more pages (companies found so far are kept)"
                                        className="flex items-center gap-1 text-gray-400 hover:text-red-500"><Square size={10}/>Stop</button>
                                )}
                            </span>
                        </div>
                        {isDirectory && imp.skipped_rows > 0 && (
                            <p className="text-[10px] text-gray-400 font-bold">{imp.skipped_rows.toLocaleString()} skipped (closed, expired or already in your list)</p>
                        )}
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-green-600 transition-all duration-500" style={{ width: `${pct}%` }}/>
                        </div>
                    </div>
                );
            })}

            {/* FILTERS */}
            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-2">
                    {STATUSES.map(s => {
                        const n = s.key ? (counts[s.key] || 0) : totalCount;
                        return (
                            <button key={s.key} onClick={() => { setStatus(s.key); setPage(1); }}
                                className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${status === s.key ? 'bg-gray-900 text-white' : 'bg-white border border-gray-100 text-gray-400 hover:text-gray-700'}`}>
                                {s.label} ({n})
                            </button>
                        );
                    })}
                </div>
                <div className="flex gap-2 flex-wrap">
                    {Object.keys(ai.categories).length > 0 && (
                        <select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }}
                            className="px-3 py-2.5 bg-white border border-gray-100 rounded-xl text-xs font-bold text-gray-600 outline-none focus:border-green-400">
                            <option value="">All types</option>
                            {Object.entries(ai.categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                            <option value="none">Not sorted yet</option>
                        </select>
                    )}
                    {ai.enabled && ai.unclassified > 0 && (
                        <button onClick={handleClassify} disabled={classifying}
                            className="flex items-center gap-2 px-4 py-2.5 bg-purple-50 text-purple-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-purple-100 disabled:opacity-50">
                            {classifying ? <Loader2 size={14} className="animate-spin"/> : <Sparkles size={14}/>} Sort with AI ({ai.unclassified})
                        </button>
                    )}
                    <div className="relative flex-1 lg:w-64">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300"/>
                        <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, email, city..."
                            className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-100 rounded-xl text-xs font-medium outline-none focus:border-green-400"/>
                    </div>
                    <button onClick={handleExport} disabled={exporting || meta.total === 0}
                        className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-600 hover:border-green-400 hover:text-green-600 disabled:opacity-40">
                        {exporting ? <Loader2 size={14} className="animate-spin"/> : <Download size={14}/>} Export
                    </button>
                </div>
            </div>

            {/* SELECTION */}
            {totalCount > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white border border-gray-100 rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-3 flex-1 flex-wrap">
                        <button onClick={selectPage} className="text-[10px] font-black text-green-600 uppercase tracking-widest hover:underline">Select Page</button>
                        <span className="text-gray-200">|</span>
                        <button onClick={() => setSelectedIds([])} className="text-[10px] font-black text-gray-400 uppercase tracking-widest hover:underline">Clear</button>
                        <span className="text-[10px] font-black text-gray-500 uppercase">{selectedIds.length} selected</span>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => setComposer({ allFound: true })} disabled={!counts.found}
                            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-100 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-600 hover:border-green-400 hover:text-green-600 disabled:opacity-40">
                            <Users size={13}/> All With Email
                        </button>
                        <button onClick={() => setComposer({ allFound: false })} disabled={selectedIds.length === 0}
                            className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-700 shadow disabled:opacity-40">
                            <Send size={13}/> New Campaign ({selectedIds.length})
                        </button>
                    </div>
                </div>
            )}

            {/* LIST */}
            {loading
                ? <div className="p-10 text-center font-black text-gray-300 text-xs uppercase tracking-widest animate-pulse">Loading Prospects...</div>
                : prospects.length === 0
                ? <div className="bg-white rounded-[2rem] border border-gray-100 p-16 text-center text-gray-300 font-black uppercase text-[10px] tracking-widest">
                    {totalCount === 0 ? 'Upload a file or read a directory link to start finding contacts' : 'No prospects match this filter'}
                  </div>
                : (
                <div className="space-y-2">
                    {prospects.map(p => (
                        <div key={p.id} onClick={() => canEmail(p) && toggleSelect(p.id)}
                            className={`bg-white rounded-2xl border p-4 transition-all ${canEmail(p) ? 'cursor-pointer' : ''} ${selectedIds.includes(p.id) ? 'border-green-400 bg-green-50/40' : 'border-gray-100 hover:border-gray-200'}`}>
                            <div className="flex items-start gap-3">
                                <div className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${!canEmail(p) ? 'border-gray-100 bg-gray-50' : selectedIds.includes(p.id) ? 'bg-green-600 border-green-600' : 'border-gray-200'}`}>
                                    {selectedIds.includes(p.id) && <CheckCircle2 size={12} className="text-white"/>}
                                </div>
                                <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-black text-gray-900 truncate">{p.company_name || p.domain}</span>
                                        {p.category && (
                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-purple-50 text-purple-600 shrink-0">{ai.categories[p.category] || p.category}</span>
                                        )}
                                    </div>
                                    {(p.summary || p.description) && <p className="text-xs text-gray-500 leading-relaxed">{p.summary || p.description}</p>}
                                    {p.website && (
                                        <a href={p.website} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                                            className="flex items-center gap-2 text-xs text-gray-400 hover:text-green-600 truncate w-fit max-w-full">
                                            <Globe size={12} className="shrink-0"/>{p.domain}
                                        </a>
                                    )}
                                    {p.email && (
                                        <div className="flex items-center gap-2 text-sm font-bold text-gray-900 truncate">
                                            <Mail size={13} className="text-gray-300 shrink-0"/>{p.email}
                                            {p.emails?.length > 1 && (
                                                <span title={p.emails.join('\n')} className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-[9px] font-black cursor-help">+{p.emails.length - 1}</span>
                                            )}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 font-medium">
                                        {p.phone && <span className="flex items-center gap-1.5"><Phone size={12} className="text-gray-300"/>{p.phone}</span>}
                                        {(p.city || p.address) && <span className="flex items-center gap-1.5"><MapPin size={12} className="text-gray-300"/>{p.address || p.city}</span>}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${STATUS_STYLES[p.status] || STATUS_STYLES.pending}`}>
                                            {p.status === 'pending' ? 'Checking...' : STATUSES.find(s => s.key === p.status)?.label}
                                        </span>
                                        {p.listing_status && (
                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-gray-50 text-gray-500">{p.listing_status}</span>
                                        )}
                                        {p.source_url && p.email && (
                                            <a href={p.source_url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                                                className="flex items-center gap-1 text-[9px] text-gray-400 font-bold uppercase hover:text-green-600">
                                                <Link2 size={10}/>Found on {foundOn(p)}
                                            </a>
                                        )}
                                        {p.last_contacted_at && (
                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-50 text-blue-500">✓ Contacted {new Date(p.last_contacted_at).toLocaleDateString()}</span>
                                        )}
                                        {p.error && <span className="text-[10px] text-gray-400">{p.error}</span>}
                                    </div>
                                </div>

                                <div className="flex items-center shrink-0">
                                    {['failed', 'no_email'].includes(p.status) && (p.website || p.detail_url) && (
                                        <button onClick={e => { e.stopPropagation(); handleRetry(p.id); }} title="Check again"
                                            className="p-2 text-gray-300 hover:text-green-600 transition-colors">
                                            <RotateCcw size={16}/>
                                        </button>
                                    )}
                                    <button onClick={e => { e.stopPropagation(); handleDelete(p.id); }} title="Remove"
                                        className="p-2 text-gray-300 hover:text-red-500 transition-colors">
                                        <Trash2 size={16}/>
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {composer && (
                <OutreachComposer prospectIds={selectedIds} allFound={composer.allFound}
                    aiEnabled={ai.enabled} categories={ai.categories} defaultCategory={category}
                    onClose={() => setComposer(null)} onSaved={onCampaignCreated}/>
            )}

            {/* PAGINATION */}
            {meta.last_page > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                    <button onClick={() => setPage(p => p - 1)} disabled={page <= 1}
                        className="p-2 rounded-xl bg-white border border-gray-100 text-gray-500 disabled:opacity-30"><ChevronLeft size={16}/></button>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Page {meta.current_page} of {meta.last_page}</span>
                    <button onClick={() => setPage(p => p + 1)} disabled={page >= meta.last_page}
                        className="p-2 rounded-xl bg-white border border-gray-100 text-gray-500 disabled:opacity-30"><ChevronRight size={16}/></button>
                </div>
            )}
        </div>
    );
}
