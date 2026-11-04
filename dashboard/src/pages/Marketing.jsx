import React, { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import ProspectsTab from '../components/ProspectsTab';
import {
    Mail, Phone, Trash2, Send, Users, CheckCircle2,
    Clock, RotateCcw, Megaphone, X, History, MailCheck,
    Upload, ImageIcon, Loader2
} from 'lucide-react';

export default function Marketing() {
    const [leads, setLeads] = useState([]);
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('subscribers');
    const [selectedIds, setSelectedIds] = useState([]);
    const [showCompose, setShowCompose] = useState(false);
    const [sending, setSending] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [imagePreview, setImagePreview] = useState(null);
    const [deletingCampaignId, setDeletingCampaignId] = useState(null);
    const fileInputRef = useRef(null);

    const [form, setForm] = useState({
        subject: '', body: '', offer_text: '',
        cta_text: 'Call Us', cta_url: 'tel:+16477122074', image_url: '',
    });

    useEffect(() => { fetchAll(); }, []);

    const fetchAll = async () => {
        try {
            const [leadsRes, campRes] = await Promise.all([
                api.get('/marketing/leads'),
                api.get('/marketing/campaigns'),
            ]);
            setLeads(leadsRes.data);
            setCampaigns(campRes.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const toggleSelect = (id) =>
        setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    const selectAll = () => setSelectedIds(leads.map(l => l.id));
    const clearSelection = () => setSelectedIds([]);

    const handleDeleteLead = async (id) => {
        if (!window.confirm('Remove this subscriber?')) return;
        await api.delete(`/marketing/leads/${id}`);
        setLeads(leads.filter(l => l.id !== id));
        setSelectedIds(selectedIds.filter(i => i !== id));
    };

    const handleDeleteCampaign = async (id) => {
        try {
            await api.delete(`/marketing/campaigns/${id}`);
            setCampaigns(campaigns.filter(c => c.id !== id));
            setDeletingCampaignId(null);
        } catch {
            alert('Failed to delete campaign.');
        }
    };

    const handleImageSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setImagePreview(URL.createObjectURL(file));
        setUploadingImage(true);
        try {
            const fd = new FormData();
            fd.append('image', file);
            const res = await api.post('/marketing/upload-image', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setForm(f => ({ ...f, image_url: res.data.url }));
        } catch {
            alert('Image upload failed. Please try again.');
            setImagePreview(null);
        } finally { setUploadingImage(false); }
    };

    const removeImage = () => {
        setImagePreview(null);
        setForm(f => ({ ...f, image_url: '' }));
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSend = async () => {
        if (selectedIds.length === 0) return alert('Select at least one subscriber.');
        if (!form.subject || !form.body) return alert('Subject and body are required.');
        setSending(true);
        try {
            await api.post('/marketing/send', { lead_ids: selectedIds, ...form });
            alert(`Email sent to ${selectedIds.length} subscriber(s)!`);
            setShowCompose(false); setSelectedIds([]); setImagePreview(null);
            setForm({ subject: '', body: '', offer_text: '', cta_text: 'Call Us', cta_url: 'tel:+16477122074', image_url: '' });
            fetchAll();
        } catch { alert('Failed to send emails.'); }
        finally { setSending(false); }
    };

    const loadCampaign = (camp) => {
        setForm({ subject: camp.subject, body: camp.body, offer_text: camp.offer_text || '', cta_text: camp.cta_text || 'Call Us', cta_url: camp.cta_url || 'tel:+16477122074', image_url: camp.image_url || '' });
        setImagePreview(camp.image_url || null);
        setTab('subscribers'); setShowCompose(true);
    };

    const emailedCount    = leads.filter(l => l.last_emailed_at).length;
    const notEmailedCount = leads.length - emailedCount;

    if (loading) return <div className="p-10 text-center font-black text-gray-300 text-xs uppercase tracking-widest animate-pulse">Loading Marketing...</div>;

    return (
        <div className="p-4 md:p-8 pt-20 lg:pt-8 space-y-6 max-w-7xl mx-auto pb-20">

            {/* HEADER */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">Marketing</h1>
                    <p className="text-gray-400 text-sm mt-1">Manage subscribers and send campaigns</p>
                </div>
                <button onClick={() => setShowCompose(!showCompose)}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg ${showCompose ? 'bg-gray-100 text-gray-600' : 'bg-green-600 text-white hover:bg-green-700'}`}>
                    {showCompose ? <X size={16}/> : <Send size={16}/>}
                    {showCompose ? 'Close' : 'Compose Email'}
                </button>
            </div>

            {/* STATS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                    { icon: <Users size={22}/>, bg: 'bg-green-50', color: 'text-green-600', label: 'Total Subscribers', value: leads.length },
                    { icon: <MailCheck size={22}/>, bg: 'bg-blue-50', color: 'text-blue-500', label: 'Emailed', value: emailedCount },
                    { icon: <Clock size={22}/>, bg: 'bg-orange-50', color: 'text-orange-500', label: 'Not Yet Emailed', value: notEmailedCount },
                ].map((s, i) => (
                    <div key={i} className="bg-white rounded-[2rem] p-6 border border-gray-100 shadow-sm flex items-center gap-4">
                        <div className={`p-3 ${s.bg} rounded-2xl ${s.color}`}>{s.icon}</div>
                        <div>
                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{s.label}</p>
                            <p className="text-2xl font-black text-gray-900">{s.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* COMPOSE PANEL */}
            {showCompose && (
                <div className="bg-white rounded-[2rem] border border-green-100 shadow-xl p-6 md:p-8 space-y-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                            <Megaphone size={16}/> Compose Campaign
                        </h2>
                        <span className="text-[10px] font-black text-green-600 uppercase tracking-widest">
                            {selectedIds.length} recipient{selectedIds.length !== 1 ? 's' : ''} selected
                        </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2 space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400">Subject *</label>
                            <input value={form.subject} onChange={e => setForm({...form, subject: e.target.value})}
                                placeholder="e.g. Special Spring Offer from That Tree Guy!"
                                className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                        </div>
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400">Main Message *</label>
                                <textarea rows={7} value={form.body} onChange={e => setForm({...form, body: e.target.value})}
                                    placeholder="Write your message here..."
                                    className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm resize-none h-full"/>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400 flex items-center gap-1">
                                    <ImageIcon size={10}/> Side Image
                                </label>
                                {!imagePreview ? (
                                    <div onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-green-400 hover:bg-green-50/30 transition-all"
                                        style={{minHeight:'168px'}}>
                                        <div className="p-3 bg-gray-100 rounded-2xl text-gray-400"><Upload size={22}/></div>
                                        <div className="text-center px-4">
                                            <p className="text-sm font-bold text-gray-500">Click to upload</p>
                                            <p className="text-[10px] text-gray-400 mt-1">JPG, PNG, WEBP · max 5MB</p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative rounded-xl overflow-hidden border border-gray-100" style={{minHeight:'168px'}}>
                                        <img src={imagePreview} alt="Preview" className="w-full object-cover" style={{maxHeight:'200px'}}/>
                                        {uploadingImage && (
                                            <div className="absolute inset-0 bg-white/70 flex items-center justify-center gap-2">
                                                <Loader2 size={20} className="animate-spin text-green-600"/>
                                                <span className="text-xs font-black text-green-700 uppercase tracking-widest">Uploading...</span>
                                            </div>
                                        )}
                                        {!uploadingImage && (
                                            <button onClick={removeImage} className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1.5 hover:bg-red-600 shadow-lg">
                                                <X size={12}/>
                                            </button>
                                        )}
                                        {form.image_url && !uploadingImage && (
                                            <div className="absolute bottom-0 left-0 right-0 px-3 py-1.5 bg-green-600/90 flex items-center gap-2">
                                                <CheckCircle2 size={12} className="text-white"/>
                                                <span className="text-[10px] font-black text-white uppercase tracking-widest">Ready to send</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageSelect}/>
                            </div>
                        </div>
                        <div className="md:col-span-2 space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400">Offer Text (optional)</label>
                            <input value={form.offer_text} onChange={e => setForm({...form, offer_text: e.target.value})}
                                placeholder="e.g. Book before May 1st — Get 30% OFF"
                                className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400">CTA Button Text</label>
                            <input value={form.cta_text} onChange={e => setForm({...form, cta_text: e.target.value})}
                                placeholder="Call Us" className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-gray-400">CTA Button URL</label>
                            <input value={form.cta_url} onChange={e => setForm({...form, cta_url: e.target.value})}
                                placeholder="tel:+16477122074" className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                        </div>
                    </div>

                    {/* EMAIL PREVIEW */}
                    <div className="rounded-2xl overflow-hidden border border-gray-100 bg-gray-50">
                        <div className="px-4 py-2 bg-gray-100 flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-red-300"/><div className="w-2 h-2 rounded-full bg-yellow-300"/><div className="w-2 h-2 rounded-full bg-green-300"/>
                            <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest ml-2">Email Preview</span>
                        </div>
                        <div className="p-3 space-y-1.5">
                            <div className="rounded-lg overflow-hidden">
                                <div style={{background:'#0d7030'}} className="flex items-center justify-between px-4 py-3 gap-2">
                                    <div className="text-[7px] text-green-200 leading-relaxed">
                                        <div className="font-black text-white text-[8px] uppercase tracking-wider mb-1">Business Information</div>
                                        +1 647-712-2074<br/>Muha@Thattreeguyts.com<br/>66 Minnewawa Rd, Mississauga
                                    </div>
                                    <img src="https://api.thattreeguyts.com/storage/branding/logo.png" alt="Logo" className="h-9 object-contain" onError={e => e.target.style.display='none'}/>
                                    <div className="text-right text-white">
                                        <div className="text-[11px] font-extralight tracking-[3px]">THAT TREE GUY</div>
                                        <div className="text-[8px] text-green-300 mt-0.5">Tree Care & Removal</div>
                                    </div>
                                </div>
                                <div style={{height:'3px',background:'rgba(0,0,0,0.15)'}}/>
                            </div>
                            <div className="bg-white rounded-lg border border-gray-100 p-3">
                                <div className="flex gap-3">
                                    <div className="flex-1 space-y-2 min-w-0">
                                        {form.body
                                            ? <p className="text-gray-700 text-[10px] leading-relaxed line-clamp-5">{form.body}</p>
                                            : <p className="text-gray-300 text-[10px] italic">Your message will appear here...</p>}
                                        {form.offer_text && (
                                            <div className="border-l-4 bg-green-50 px-2 py-1.5 rounded-r" style={{borderColor:'#0d7030'}}>
                                                <p className="font-black text-[10px]" style={{color:'#0d7030'}}>{form.offer_text}</p>
                                            </div>
                                        )}
                                        <span className="inline-block text-white text-[8px] font-black uppercase px-3 py-1.5 rounded tracking-widest" style={{background:'#0d7030'}}>
                                            {form.cta_text || 'Call Us'}
                                        </span>
                                    </div>
                                    {imagePreview && (
                                        <div className="flex-shrink-0 rounded-lg overflow-hidden" style={{width:'90px'}}>
                                            <img src={imagePreview} alt="" className="w-full h-full object-cover"/>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="text-center text-[8px] text-gray-400 uppercase tracking-widest py-1">That Tree Guy Tree Services • Licensed & Insured</div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-1">
                        <button onClick={handleSend} disabled={sending || selectedIds.length === 0 || uploadingImage}
                            className="flex-1 bg-green-600 text-white py-3 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-green-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                            {sending ? <><Loader2 size={14} className="animate-spin"/> Sending...</> : <><Send size={14}/> Send to {selectedIds.length} Subscriber{selectedIds.length !== 1 ? 's' : ''}</>}
                        </button>
                        {selectedIds.length === 0 && <p className="text-[10px] text-orange-500 font-bold uppercase self-center">↓ Select subscribers below first</p>}
                    </div>
                </div>
            )}

            {/* TABS */}
            <div className="flex gap-2 border-b border-gray-100 overflow-x-auto">
                {['subscribers','prospects','campaigns'].map(t => (
                    <button key={t} onClick={() => setTab(t)}
                        className={`px-5 py-3 whitespace-nowrap font-black text-[10px] uppercase tracking-widest border-b-2 transition-all ${tab === t ? 'border-green-600 text-green-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
                        {t === 'subscribers' ? `Subscribers (${leads.length})` : t === 'prospects' ? 'Prospects' : `Past Campaigns (${campaigns.length})`}
                    </button>
                ))}
            </div>

            {/* ── SUBSCRIBERS TAB ── */}
            {tab === 'subscribers' && (
                <div className="space-y-3">
                    {leads.length > 0 && (
                        <div className="flex items-center gap-3 px-1">
                            <button onClick={selectAll} className="text-[10px] font-black text-green-600 uppercase tracking-widest hover:underline">Select All</button>
                            <span className="text-gray-200">|</span>
                            <button onClick={clearSelection} className="text-[10px] font-black text-gray-400 uppercase tracking-widest hover:underline">Clear</button>
                            {selectedIds.length > 0 && <span className="text-[10px] font-black text-gray-500 uppercase">{selectedIds.length} selected</span>}
                        </div>
                    )}

                    {leads.length === 0
                        ? <div className="bg-white rounded-[2rem] border border-gray-100 p-16 text-center text-gray-300 font-black uppercase text-[10px] tracking-widest">No subscribers yet</div>
                        : (
                        <div className="space-y-2">
                            {leads.map(lead => (
                                <div key={lead.id}
                                    onClick={() => toggleSelect(lead.id)}
                                    className={`bg-white rounded-2xl border p-4 cursor-pointer transition-all ${selectedIds.includes(lead.id) ? 'border-green-400 bg-green-50/40' : 'border-gray-100 hover:border-gray-200'}`}
                                >
                                    <div className="flex items-start gap-3">
                                        {/* Checkbox */}
                                        <div className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${selectedIds.includes(lead.id) ? 'bg-green-600 border-green-600' : 'border-gray-200'}`}>
                                            {selectedIds.includes(lead.id) && <CheckCircle2 size={12} className="text-white"/>}
                                        </div>

                                        {/* Info */}
                                        <div className="flex-1 min-w-0 space-y-1">
                                            <div className="flex items-center gap-2 text-sm font-bold text-gray-900 truncate">
                                                <Mail size={13} className="text-gray-300 shrink-0"/>{lead.email}
                                            </div>
                                            {lead.phone && (
                                                <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                                                    <Phone size={12} className="text-gray-300"/>{lead.phone}
                                                </div>
                                            )}
                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                <span className="text-[9px] text-gray-400 font-bold uppercase">
                                                    Subscribed {new Date(lead.created_at).toLocaleDateString()}
                                                </span>
                                                {lead.last_emailed_at
                                                    ? <span className="px-2 py-0.5 bg-green-50 text-green-700 rounded-full text-[9px] font-black uppercase">✓ Emailed {new Date(lead.last_emailed_at).toLocaleDateString()}</span>
                                                    : <span className="px-2 py-0.5 bg-orange-50 text-orange-500 rounded-full text-[9px] font-black uppercase">Pending</span>
                                                }
                                            </div>
                                        </div>

                                        {/* Delete */}
                                        <button onClick={e => { e.stopPropagation(); handleDeleteLead(lead.id); }}
                                            className="p-2 text-gray-300 hover:text-red-500 transition-colors shrink-0">
                                            <Trash2 size={16}/>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ── PROSPECTS TAB ── */}
            {tab === 'prospects' && <ProspectsTab/>}

            {/* ── CAMPAIGNS TAB ── */}
            {tab === 'campaigns' && (
                <div className="space-y-4">
                    {campaigns.length === 0
                        ? <div className="bg-white rounded-[2rem] border border-gray-100 p-16 text-center text-gray-300 font-black uppercase text-[10px] tracking-widest">No campaigns sent yet</div>
                        : campaigns.map(camp => (
                            <div key={camp.id} className="bg-white rounded-[2rem] border border-gray-100 shadow-sm p-6 space-y-4">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2 bg-green-50 rounded-xl text-green-600 shrink-0"><History size={16}/></div>
                                        <h3 className="font-black text-gray-900 truncate">{camp.subject}</h3>
                                    </div>
                                    {/* Delete campaign */}
                                    {deletingCampaignId === camp.id ? (
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="text-[10px] text-red-500 font-black uppercase hidden sm:block">Sure?</span>
                                            <button onClick={() => handleDeleteCampaign(camp.id)} className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-[10px] font-black uppercase hover:bg-red-600">Delete</button>
                                            <button onClick={() => setDeletingCampaignId(null)} className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-[10px] font-black uppercase">Cancel</button>
                                        </div>
                                    ) : (
                                        <button onClick={() => setDeletingCampaignId(camp.id)}
                                            className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all shrink-0">
                                            <Trash2 size={16}/>
                                        </button>
                                    )}
                                </div>

                                <p className="text-sm text-gray-400 line-clamp-2">{camp.body}</p>

                                {camp.offer_text && (
                                    <div className="inline-block px-3 py-1 bg-green-50 text-green-700 rounded-lg text-[10px] font-black uppercase tracking-widest">
                                        🎯 {camp.offer_text}
                                    </div>
                                )}

                                <div className="flex flex-wrap items-center gap-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                    <span className="flex items-center gap-1"><Users size={12}/> {camp.recipients_count} recipients</span>
                                    <span className="flex items-center gap-1"><Clock size={12}/> {new Date(camp.sent_at).toLocaleDateString()}</span>
                                    {camp.image_url && <span className="flex items-center gap-1 text-blue-400"><ImageIcon size={12}/> Has image</span>}
                                </div>

                                <button onClick={() => loadCampaign(camp)}
                                    className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-gray-900 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-green-600 transition-all">
                                    <RotateCcw size={14}/> Reuse This Campaign
                                </button>
                            </div>
                        ))
                    }
                </div>
            )}
        </div>
    );
}
