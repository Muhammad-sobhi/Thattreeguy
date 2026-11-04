import React, { useState, useRef } from 'react';
import api from '../api/axios';
import { X, Loader2, Upload, ImageIcon, Sparkles } from 'lucide-react';

const VARIABLES = [
    { key: 'company', hint: 'Company name (or website if unknown)' },
    { key: 'city',    hint: 'City (or "your area" if unknown)' },
    { key: 'website', hint: 'Their website, e.g. greenvalley.ca' },
];

const inputClass = 'w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm font-medium outline-none focus:border-green-400 focus:bg-white transition-all';
const labelClass = 'block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2';

/**
 * Create a prospect campaign (from selected prospects or all eligible ones),
 * or edit the template of a draft campaign.
 */
export default function OutreachComposer({ prospectIds = [], allFound = false, campaign = null, aiEnabled = false, categories = {}, defaultCategory = '', onClose, onSaved }) {
    const [form, setForm] = useState({
        name:       campaign?.name || `Outreach ${new Date().toLocaleDateString()}`,
        subject:    campaign?.subject || 'Landscaping & tree care for {{company}}',
        body:       campaign?.body || "Hi {{company}} team,\n\nI'm reaching out from That Tree Guy, a licensed and insured tree and landscaping company serving {{city}}.\n\nWe help property owners keep their outdoor spaces safe, clean and professionally maintained — tree removal, pruning, seasonal cleanups and ongoing maintenance.\n\nWould you be open to a free estimate for your property?",
        offer_text: campaign?.offer_text || '',
        cta_text:   campaign?.cta_text || 'Call Us',
        cta_url:    campaign?.cta_url || 'tel:+16477122074',
        image_url:  campaign?.image_url || '',
    });
    const [audienceCategory, setAudienceCategory] = useState(defaultCategory && defaultCategory !== 'none' ? defaultCategory : '');
    const [aiPersonalize, setAiPersonalize] = useState(false);
    const [aiBrief, setAiBrief] = useState({ goal: 'Offer a free estimate for tree care and grounds maintenance this season', offer: '' });
    const [aiWriting, setAiWriting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [error, setError] = useState('');
    const lastField = useRef('body');
    const fields = { subject: useRef(null), body: useRef(null) };
    const fileInputRef = useRef(null);

    const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));

    const insertVariable = (key) => {
        const field = lastField.current;
        const el = fields[field].current;
        const token = `{{${key}}}`;
        const start = el?.selectionStart ?? form[field].length;
        const end = el?.selectionEnd ?? start;
        setForm(f => ({ ...f, [field]: f[field].slice(0, start) + token + f[field].slice(end) }));
        requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + token.length, start + token.length); });
    };

    const handleImage = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploadingImage(true);
        try {
            const fd = new FormData();
            fd.append('image', file);
            const res = await api.post('/marketing/upload-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            setForm(f => ({ ...f, image_url: res.data.url }));
        } catch { setError('Image upload failed'); }
        finally { setUploadingImage(false); }
    };

    const writeWithAi = async () => {
        setAiWriting(true); setError('');
        try {
            const res = await api.post('/marketing/outreach-campaigns/ai-template', {
                category: audienceCategory || undefined, goal: aiBrief.goal, offer: aiBrief.offer || undefined,
            });
            setForm(f => ({ ...f, subject: res.data.subject, body: res.data.body, offer_text: res.data.offer_text || '' }));
        } catch (err) {
            setError(err.response?.data?.message || 'AI could not write the template');
        } finally { setAiWriting(false); }
    };

    const handleSave = async () => {
        setSaving(true); setError('');
        try {
            const res = campaign
                ? await api.put(`/marketing/outreach-campaigns/${campaign.id}`, form)
                : await api.post('/marketing/outreach-campaigns', {
                    ...form,
                    ai_personalize: aiPersonalize,
                    ...(allFound ? { all_found: true, category: audienceCategory || undefined } : { prospect_ids: prospectIds }),
                });
            onSaved(res.data);
        } catch (err) {
            const errors = err.response?.data?.errors;
            setError(errors ? Object.values(errors).flat()[0] : (err.response?.data?.message || 'Could not save the campaign'));
        } finally { setSaving(false); }
    };

    const audience = campaign
        ? 'Saving rewrites every draft in this campaign from the template (individual edits are replaced).'
        : allFound ? 'All prospects with an email that were never contacted.' : `${prospectIds.length} selected prospects (already contacted or unsubscribed ones are skipped).`;

    return (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4 md:p-10" onClick={onClose}>
            <div className="bg-white rounded-[2rem] w-full max-w-3xl shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="flex items-start justify-between p-6 md:p-8 border-b border-gray-100">
                    <div>
                        <h2 className="text-xl font-black text-gray-900">{campaign ? 'Edit Campaign Template' : 'New Prospect Campaign'}</h2>
                        <p className="text-xs text-gray-400 mt-1">{audience}</p>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-700"><X size={20}/></button>
                </div>

                <div className="p-6 md:p-8 space-y-5">
                    <div>
                        <label className={labelClass}>Campaign Name (internal)</label>
                        <input value={form.name} onChange={set('name')} className={inputClass}/>
                    </div>

                    {!campaign && allFound && Object.keys(categories).length > 0 && (
                        <div>
                            <label className={labelClass}>Send To</label>
                            <select value={audienceCategory} onChange={e => setAudienceCategory(e.target.value)} className={inputClass}>
                                <option value="">All business types</option>
                                {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>Only: {label}</option>)}
                            </select>
                        </div>
                    )}

                    {aiEnabled ? (
                        <div className="bg-purple-50/60 border border-purple-100 rounded-2xl p-4 space-y-3">
                            <p className="text-[10px] font-black text-purple-700 uppercase tracking-widest flex items-center gap-1.5"><Sparkles size={12}/> Write the template with AI</p>
                            {!(!campaign && allFound) && Object.keys(categories).length > 0 && (
                                <select value={audienceCategory} onChange={e => setAudienceCategory(e.target.value)} className={inputClass}>
                                    <option value="">Audience: mixed businesses</option>
                                    {Object.entries(categories).map(([key, label]) => <option key={key} value={key}>Audience: {label}</option>)}
                                </select>
                            )}
                            <textarea value={aiBrief.goal} onChange={e => setAiBrief(b => ({ ...b, goal: e.target.value }))} rows={2}
                                placeholder="What should this campaign achieve?" className={`${inputClass} resize-y`}/>
                            <input value={aiBrief.offer} onChange={e => setAiBrief(b => ({ ...b, offer: e.target.value }))}
                                placeholder="Offer (optional) — AI never invents one" className={inputClass}/>
                            <button type="button" onClick={writeWithAi} disabled={aiWriting || !aiBrief.goal.trim()}
                                className="flex items-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-purple-700 disabled:opacity-50">
                                {aiWriting ? <Loader2 size={13} className="animate-spin"/> : <Sparkles size={13}/>} {aiWriting ? 'Writing...' : 'Write with AI'}
                            </button>
                        </div>
                    ) : (
                        <p className="text-[11px] text-gray-400">AI writing is off. Add a Claude API key on the server (ANTHROPIC_API_KEY) to turn it on.</p>
                    )}

                    <div className="bg-green-50/60 border border-green-100 rounded-2xl p-4">
                        <p className="text-[10px] font-black text-green-700 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Sparkles size={12}/> Personalize — click to insert</p>
                        <div className="flex flex-wrap gap-2">
                            {VARIABLES.map(v => (
                                <button key={v.key} type="button" onClick={() => insertVariable(v.key)} title={v.hint}
                                    className="px-3 py-1.5 bg-white border border-green-200 rounded-lg text-xs font-bold text-green-700 hover:bg-green-600 hover:text-white transition-all">
                                    {`{{${v.key}}}`}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>Subject *</label>
                        <input ref={fields.subject} value={form.subject} onChange={set('subject')} onFocus={() => { lastField.current = 'subject'; }} className={inputClass}/>
                    </div>

                    <div>
                        <label className={labelClass}>Message *</label>
                        <textarea ref={fields.body} value={form.body} onChange={set('body')} onFocus={() => { lastField.current = 'body'; }} rows={9} className={`${inputClass} resize-y leading-relaxed`}/>
                    </div>

                    <div>
                        <label className={labelClass}>Offer Text (optional)</label>
                        <input value={form.offer_text} onChange={set('offer_text')} placeholder="e.g. Free estimate + 15% off your first job" className={inputClass}/>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className={labelClass}>Button Text</label>
                            <input value={form.cta_text} onChange={set('cta_text')} className={inputClass}/>
                        </div>
                        <div>
                            <label className={labelClass}>Button Link</label>
                            <input value={form.cta_url} onChange={set('cta_url')} className={inputClass}/>
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>Side Image (optional)</label>
                        <input type="file" ref={fileInputRef} accept="image/*" onChange={handleImage} className="hidden"/>
                        {form.image_url ? (
                            <div className="flex items-center gap-3">
                                <img src={form.image_url} alt="" className="h-16 w-16 object-cover rounded-xl border border-gray-100"/>
                                <button type="button" onClick={() => setForm(f => ({ ...f, image_url: '' }))} className="text-xs font-bold text-red-500 hover:underline">Remove</button>
                            </div>
                        ) : (
                            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadingImage}
                                className="flex items-center gap-2 px-4 py-3 bg-gray-50 border border-dashed border-gray-200 rounded-xl text-xs font-bold text-gray-500 hover:border-green-400">
                                {uploadingImage ? <Loader2 size={14} className="animate-spin"/> : <ImageIcon size={14}/>} Upload image
                            </button>
                        )}
                    </div>

                    {!campaign && aiEnabled && (
                        <label className="flex items-start gap-3 p-4 bg-purple-50/60 border border-purple-100 rounded-2xl cursor-pointer">
                            <input type="checkbox" checked={aiPersonalize} onChange={e => setAiPersonalize(e.target.checked)} className="mt-0.5 accent-purple-600"/>
                            <span>
                                <span className="block text-xs font-black text-purple-700">Personalize each email with AI</span>
                                <span className="block text-[11px] text-gray-500 mt-0.5">AI rewrites every draft for its company using what their website says, keeping your message and offer. You still review everything before sending.</span>
                            </span>
                        </label>
                    )}

                    {error && <div className="px-4 py-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold">{error}</div>}
                </div>

                <div className="flex justify-end gap-3 p-6 md:p-8 border-t border-gray-100">
                    <button onClick={onClose} className="px-5 py-3 rounded-xl text-xs font-black uppercase tracking-widest text-gray-500 hover:bg-gray-50">Cancel</button>
                    <button onClick={handleSave} disabled={saving || uploadingImage}
                        className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-green-700 shadow-lg disabled:opacity-60">
                        {saving ? <Loader2 size={14} className="animate-spin"/> : <Upload size={14}/>}
                        {campaign ? 'Update Drafts' : 'Create Drafts for Review'}
                    </button>
                </div>
            </div>
        </div>
    );
}
