import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import OutreachComposer from './OutreachComposer';
import {
    ArrowLeft, CheckCircle2, Pause, Play, Trash2, Send, Loader2, Pencil, Eye,
    X, AlertTriangle, Mail, ChevronLeft, ChevronRight, Inbox, Sparkles
} from 'lucide-react';

const STATUS_STYLES = {
    draft:     'bg-gray-100 text-gray-500',
    approved:  'bg-blue-50 text-blue-500',
    sending:   'bg-blue-50 text-blue-500',
    paused:    'bg-orange-50 text-orange-500',
    completed: 'bg-green-50 text-green-700',
    sent:      'bg-green-50 text-green-700',
    failed:    'bg-red-50 text-red-500',
    skipped:   'bg-gray-100 text-gray-400',
};
const STATUS_LABELS = { approved: 'Queued', sending: 'Sending' };

const Badge = ({ status }) => (
    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${STATUS_STYLES[status] || STATUS_STYLES.draft}`}>
        {STATUS_LABELS[status] || status}
    </span>
);

const errorMessage = (err, fallback) => {
    const errors = err.response?.data?.errors;
    return errors ? Object.values(errors).flat()[0] : (err.response?.data?.message || fallback);
};

export default function OutreachCampaigns({ openCampaignId, onOpened }) {
    const [campaigns, setCampaigns] = useState([]);
    const [sending, setSending] = useState(null);
    const [aiEnabled, setAiEnabled] = useState(false);
    const [selectedId, setSelectedId] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchCampaigns = useCallback(async () => {
        try {
            const res = await api.get('/marketing/outreach-campaigns');
            setCampaigns(res.data.campaigns);
            setSending(res.data.sending);
            setAiEnabled(res.data.ai_enabled);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => { fetchCampaigns(); }, [fetchCampaigns]);

    useEffect(() => {
        if (openCampaignId) { setSelectedId(openCampaignId); onOpened?.(); }
    }, [openCampaignId, onOpened]);

    if (selectedId) {
        return <CampaignReview id={selectedId} sending={sending} aiEnabled={aiEnabled} onBack={() => { setSelectedId(null); fetchCampaigns(); }}/>;
    }

    if (loading) return <div className="p-10 text-center font-black text-gray-300 text-xs uppercase tracking-widest animate-pulse">Loading Campaigns...</div>;

    return (
        <div className="space-y-3">
            {sending && <SendingInfo sending={sending}/>}
            {campaigns.length === 0
                ? <div className="bg-white rounded-[2rem] border border-gray-100 p-16 text-center text-gray-300 font-black uppercase text-[10px] tracking-widest">
                    No prospect campaigns yet — select prospects and click "New Campaign"
                  </div>
                : campaigns.map(c => (
                    <button key={c.id} onClick={() => setSelectedId(c.id)}
                        className="w-full text-left bg-white rounded-2xl border border-gray-100 p-5 hover:border-green-300 transition-all">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1"><Badge status={c.status}/><span className="text-[9px] text-gray-400 font-bold uppercase">{new Date(c.created_at).toLocaleDateString()}</span></div>
                                <div className="font-black text-gray-900 truncate">{c.name}</div>
                                <div className="text-xs text-gray-400 truncate">{c.subject}</div>
                            </div>
                            <Progress counts={c.counts}/>
                        </div>
                    </button>
                ))
            }
        </div>
    );
}

function SendingInfo({ sending }) {
    if (!sending.configured) {
        return (
            <div className="flex items-start gap-3 px-5 py-4 bg-orange-50 text-orange-700 rounded-2xl text-xs font-bold">
                <AlertTriangle size={16} className="shrink-0 mt-0.5"/>
                No outreach mailbox is configured on the server yet. You can create and review drafts, but sending is disabled until a mailbox is added.
            </div>
        );
    }
    return (
        <div className="flex items-center gap-3 px-5 py-3 bg-white border border-gray-100 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-400">
            <Inbox size={14} className="text-green-600"/>
            {sending.mailboxes} mailbox{sending.mailboxes > 1 ? 'es' : ''} • up to {sending.daily_capacity} emails per day • weekdays, business hours
        </div>
    );
}

function Progress({ counts }) {
    const done = counts.sent + counts.failed + counts.skipped;
    return (
        <div className="text-right shrink-0">
            <div className="text-sm font-black text-gray-900">{counts.sent} <span className="text-gray-300">/ {counts.total}</span></div>
            <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">sent</div>
            {counts.total > 0 && done < counts.total && counts.draft === 0 && (
                <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden mt-2 ml-auto">
                    <div className="h-full bg-green-600" style={{ width: `${(done / counts.total) * 100}%` }}/>
                </div>
            )}
        </div>
    );
}

function CampaignReview({ id, sending, aiEnabled, onBack }) {
    const [campaign, setCampaign] = useState(null);
    const [emails, setEmails] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [busy, setBusy] = useState(null);
    const [notice, setNotice] = useState(null);
    const [testEmail, setTestEmail] = useState('');
    const [editingTemplate, setEditingTemplate] = useState(false);
    const [openEmail, setOpenEmail] = useState(null);

    const fetchCampaign = useCallback(async () => {
        try {
            const res = await api.get(`/marketing/outreach-campaigns/${id}`, { params: { page } });
            setCampaign(res.data.campaign);
            setEmails(res.data.emails);
            setMeta(res.data.meta);
        } catch (err) { console.error(err); }
    }, [id, page]);

    useEffect(() => { fetchCampaign(); }, [fetchCampaign]);

    // Live progress while sending
    const aiPending = campaign?.counts?.ai_pending || 0;
    useEffect(() => {
        if (campaign?.status !== 'sending' && !aiPending) return;
        const t = setInterval(fetchCampaign, aiPending ? 4000 : 10000);
        return () => clearInterval(t);
    }, [campaign?.status, aiPending, fetchCampaign]);

    const run = async (key, request, confirmText) => {
        if (confirmText && !window.confirm(confirmText)) return;
        setBusy(key); setNotice(null);
        try {
            const res = await request();
            if (res?.data?.message) setNotice({ type: 'success', text: res.data.message });
            await fetchCampaign();
            return res;
        } catch (err) {
            setNotice({ type: 'error', text: errorMessage(err, 'Something went wrong') });
        } finally { setBusy(null); }
    };

    if (!campaign) return <div className="p-10 text-center font-black text-gray-300 text-xs uppercase tracking-widest animate-pulse">Loading Campaign...</div>;

    const isDraft = campaign.status === 'draft';
    const c = campaign.counts;

    return (
        <div className="space-y-4">
            <button onClick={onBack} className="flex items-center gap-2 text-[10px] font-black text-gray-400 uppercase tracking-widest hover:text-gray-700">
                <ArrowLeft size={14}/> All Campaigns
            </button>

            {/* HEADER */}
            <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1"><Badge status={campaign.status}/></div>
                        <h2 className="text-xl font-black text-gray-900">{campaign.name}</h2>
                        <p className="text-xs text-gray-400 mt-1 truncate">Subject: {campaign.subject}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                        {isDraft && (
                            <button onClick={() => setEditingTemplate(true)}
                                className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 rounded-xl text-[10px] font-black uppercase tracking-widest text-gray-600 hover:bg-gray-100">
                                <Pencil size={13}/> Edit Template
                            </button>
                        )}
                        {campaign.status === 'sending' && (
                            <button onClick={() => run('pause', () => api.post(`/marketing/outreach-campaigns/${id}/pause`))}
                                className="flex items-center gap-2 px-4 py-2.5 bg-orange-50 text-orange-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-orange-100">
                                <Pause size={13}/> Pause
                            </button>
                        )}
                        {campaign.status === 'paused' && (
                            <button onClick={() => run('resume', () => api.post(`/marketing/outreach-campaigns/${id}/resume`))}
                                className="flex items-center gap-2 px-4 py-2.5 bg-green-50 text-green-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-100">
                                <Play size={13}/> Resume
                            </button>
                        )}
                        {campaign.status !== 'sending' && (
                            <button onClick={async () => { const res = await run('delete', () => api.delete(`/marketing/outreach-campaigns/${id}`), 'Delete this campaign and all its emails?'); if (res) onBack(); }}
                                className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-100">
                                <Trash2 size={13}/> Delete
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[['Drafts', c.draft], ['Queued', c.approved], ['Sent', c.sent], ['Failed', c.failed], ['Skipped', c.skipped]].map(([label, n]) => (
                        <div key={label} className="bg-gray-50 rounded-2xl p-3">
                            <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{label}</div>
                            <div className="text-xl font-black text-gray-900">{n}</div>
                        </div>
                    ))}
                </div>

                {aiPending > 0 && (
                    <div className="flex items-center gap-2 px-4 py-3 bg-purple-50 text-purple-700 rounded-xl text-xs font-bold">
                        <Loader2 size={14} className="animate-spin"/> AI is writing {aiPending} personalized email{aiPending > 1 ? 's' : ''}… you can review the finished ones meanwhile.
                    </div>
                )}

                {isDraft && (
                    <div className="flex flex-col lg:flex-row gap-3 pt-1">
                        <div className="flex flex-1 gap-2">
                            <input value={testEmail} onChange={e => setTestEmail(e.target.value)} type="email" placeholder="your@email.com"
                                className="flex-1 min-w-0 px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm outline-none focus:border-green-400"/>
                            <button onClick={() => run('test', () => api.post(`/marketing/outreach-campaigns/${id}/test`, { email: testEmail }))}
                                disabled={!testEmail || busy === 'test' || !sending?.configured}
                                title={sending?.configured ? '' : 'No outreach mailbox configured'}
                                className="flex items-center gap-2 px-4 py-3 bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-gray-700 disabled:opacity-40 shrink-0">
                                {busy === 'test' ? <Loader2 size={13} className="animate-spin"/> : <Mail size={13}/>} Send Test
                            </button>
                        </div>
                        <button onClick={() => run('approve', () => api.post(`/marketing/outreach-campaigns/${id}/approve`),
                                `Approve all ${c.draft} emails? They will be sent automatically during business hours.`)}
                            disabled={c.draft === 0 || busy === 'approve' || !sending?.configured || aiPending > 0}
                            className="flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-green-700 shadow-lg disabled:opacity-40">
                            {busy === 'approve' ? <Loader2 size={14} className="animate-spin"/> : <CheckCircle2 size={14}/>} Approve All ({c.draft})
                        </button>
                    </div>
                )}

                {notice && (
                    <div className={`px-4 py-3 rounded-xl text-xs font-bold ${notice.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>{notice.text}</div>
                )}
            </div>

            {/* EMAILS */}
            <div className="space-y-2">
                {emails.map(e => (
                    <div key={e.id} className="bg-white rounded-2xl border border-gray-100 p-4 flex items-start gap-3 hover:border-gray-200">
                        <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <Badge status={e.status}/>
                                {e.ai_status && (
                                    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${e.ai_status === 'failed' ? 'bg-red-50 text-red-500' : 'bg-purple-50 text-purple-600'}`}>
                                        {e.ai_status === 'pending' ? <Loader2 size={9} className="animate-spin"/> : <Sparkles size={9}/>}
                                        {e.ai_status === 'pending' ? 'AI writing' : e.ai_status === 'done' ? 'AI written' : 'AI failed'}
                                    </span>
                                )}
                                <span className="font-black text-gray-900 text-sm truncate">{e.prospect?.company_name || e.prospect?.domain || e.email}</span>
                            </div>
                            <div className="text-xs text-gray-500 truncate">{e.email}</div>
                            <div className="text-xs text-gray-400 truncate">{e.subject}</div>
                            {e.sent_at && <div className="text-[9px] font-bold text-gray-400 uppercase">Sent {new Date(e.sent_at).toLocaleString()}</div>}
                            {e.error && <div className="text-[10px] text-red-400">{e.error}</div>}
                        </div>
                        <div className="flex items-center shrink-0">
                            <button onClick={() => setOpenEmail(e)} title={e.status === 'draft' ? 'Preview & edit' : 'Preview'} className="p-2 text-gray-300 hover:text-green-600"><Eye size={16}/></button>
                            {['draft', 'approved'].includes(e.status) && (
                                <button onClick={() => run(`rm-${e.id}`, () => api.delete(`/marketing/outreach-emails/${e.id}`), `Remove ${e.email} from this campaign?`)}
                                    title="Remove" className="p-2 text-gray-300 hover:text-red-500"><X size={16}/></button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {meta.last_page > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                    <button onClick={() => setPage(p => p - 1)} disabled={page <= 1} className="p-2 rounded-xl bg-white border border-gray-100 text-gray-500 disabled:opacity-30"><ChevronLeft size={16}/></button>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Page {meta.current_page} of {meta.last_page}</span>
                    <button onClick={() => setPage(p => p + 1)} disabled={page >= meta.last_page} className="p-2 rounded-xl bg-white border border-gray-100 text-gray-500 disabled:opacity-30"><ChevronRight size={16}/></button>
                </div>
            )}

            {editingTemplate && (
                <OutreachComposer campaign={campaign} aiEnabled={aiEnabled} onClose={() => setEditingTemplate(false)}
                    onSaved={(data) => { setEditingTemplate(false); setNotice({ type: 'success', text: data.message }); fetchCampaign(); }}/>
            )}
            {openEmail && (
                <EmailPreview email={openEmail} onClose={() => setOpenEmail(null)} onSaved={() => { setOpenEmail(null); fetchCampaign(); }}/>
            )}
        </div>
    );
}

function EmailPreview({ email, onClose, onSaved }) {
    const [html, setHtml] = useState('');
    const [subject, setSubject] = useState(email.subject);
    const [body, setBody] = useState(email.body);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const editable = email.status === 'draft';

    const loadPreview = useCallback(async () => {
        const res = await api.get(`/marketing/outreach-emails/${email.id}/preview`, { responseType: 'text', headers: { Accept: 'text/html' } });
        setHtml(res.data);
    }, [email.id]);

    useEffect(() => { loadPreview(); }, [loadPreview]);

    const save = async () => {
        setSaving(true); setError('');
        try {
            await api.put(`/marketing/outreach-emails/${email.id}`, { subject, body });
            onSaved();
        } catch (err) { setError(errorMessage(err, 'Could not save')); }
        finally { setSaving(false); }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4 md:p-10" onClick={onClose}>
            <div className="bg-white rounded-[2rem] w-full max-w-5xl shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="flex items-start justify-between p-6 border-b border-gray-100">
                    <div className="min-w-0">
                        <h2 className="text-lg font-black text-gray-900 truncate">To: {email.email}</h2>
                        <p className="text-xs text-gray-400 truncate">{email.prospect?.company_name || email.prospect?.domain}</p>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-700"><X size={20}/></button>
                </div>
                <div className={`grid gap-6 p-6 ${editable ? 'lg:grid-cols-2' : ''}`}>
                    {editable && (
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Subject</label>
                                <input value={subject} onChange={e => setSubject(e.target.value)}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm outline-none focus:border-green-400"/>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Message</label>
                                <textarea value={body} onChange={e => setBody(e.target.value)} rows={14}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm outline-none focus:border-green-400 resize-y leading-relaxed"/>
                            </div>
                            {error && <div className="px-4 py-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold">{error}</div>}
                            <button onClick={save} disabled={saving}
                                className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-green-700 disabled:opacity-60">
                                {saving ? <Loader2 size={14} className="animate-spin"/> : <Send size={14}/>} Save This Email
                            </button>
                        </div>
                    )}
                    <div>
                        <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Exactly what they will receive{editable ? ' (saved version)' : ''}</div>
                        <div className="text-xs font-bold text-gray-700 mb-2 truncate">Subject: {email.subject}</div>
                        <iframe title="Email preview" srcDoc={html} sandbox="allow-same-origin" className="w-full h-[520px] rounded-xl border border-gray-100 bg-gray-50"/>
                    </div>
                </div>
            </div>
        </div>
    );
}
