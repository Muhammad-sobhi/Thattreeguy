import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
    Plus, X, Pencil, Trash2, Check, Loader2,
    Calendar, Clock, User, ClipboardList, DollarSign, FileText
} from 'lucide-react';

const SERVICE_TYPES = [
    'Tree Removal',
    'Tree Trimming',
    'Stump Grinding',
    'Tree Planting',
    'Emergency Service',
    'Lot Clearing',
    'Crown Reduction',
    'Cable & Bracing',
    'Tree Health Assessment',
    'Other',
];

const STATUS_COLORS = {
    scheduled: 'bg-blue-100 text-blue-700',
    visited:   'bg-yellow-100 text-yellow-700',
    quoted:    'bg-green-100 text-green-700',
};

export default function Estimates() {
    const { user } = useAuth();
    const navigate  = useNavigate();
    const isAdmin   = user?.role === 'super_admin';

    const [estimates, setEstimates] = useState([]);
    const [leads, setLeads]         = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading]     = useState(true);
    const [activeFilter, setActiveFilter] = useState('all');

    const [showForm, setShowForm] = useState(false);
    const [saving, setSaving]     = useState(false);
    const [form, setForm]         = useState({
        lead_id: '', employee_id: '', visit_date: '', visit_time: '', service_type: '', notes: ''
    });

    const [visitingId, setVisitingId]   = useState(null);
    const [visitForm, setVisitForm]     = useState({ estimated_price: '', scope_of_work: '' });
    const [savingVisit, setSavingVisit] = useState(false);

    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => { fetchAll(); }, []);

    const fetchAll = async () => {
        setLoading(true);
        try {
            const requests = [api.get('/estimates')];
            if (isAdmin) {
                requests.push(api.get('/leads'));
                requests.push(api.get('/users'));
            }
            const results = await Promise.all(requests);
            setEstimates(Array.isArray(results[0].data) ? results[0].data : []);
            if (isAdmin) {
                setLeads(Array.isArray(results[1].data) ? results[1].data : []);
                setEmployees((results[2].data || []).filter(u => u.role !== 'super_admin'));
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const handleCreate = async (e) => {
        e.preventDefault(); setSaving(true);
        try {
            await api.post('/estimates', form);
            setShowForm(false);
            setForm({ lead_id: '', employee_id: '', visit_date: '', visit_time: '', service_type: '', notes: '' });
            await fetchAll();
        } catch (err) { alert(err.response?.data?.message || 'Failed to create estimate.'); }
        finally { setSaving(false); }
    };

    const openVisitForm = (est) => {
        setVisitingId(est.id);
        setVisitForm({ estimated_price: est.estimated_price || '', scope_of_work: est.scope_of_work || '' });
    };

    const handleSaveVisit = async (id) => {
        setSavingVisit(true);
        try {
            await api.patch(`/estimates/${id}`, {
                ...visitForm,
                estimated_price: parseFloat(visitForm.estimated_price),
                status: 'visited',
            });
            setVisitingId(null);
            await fetchAll();
        } catch (err) { alert('Failed to save visit details.'); }
        finally { setSavingVisit(false); }
    };

    const handleCreateQuote = (est) => {
        sessionStorage.setItem('estimate_prefill', JSON.stringify({
            lead_id:     est.lead_id,
            price:       est.estimated_price,
            description: est.scope_of_work,
            service:     est.service_type,
            estimate_id: est.id,
        }));
        navigate('/offers');
    };

    const handleDelete = async (id) => {
        try {
            await api.delete(`/estimates/${id}`);
            setDeletingId(null);
            await fetchAll();
        } catch (err) { alert('Failed to delete.'); }
    };

    const filtered = estimates.filter(e =>
        activeFilter === 'all' || e.status === activeFilter
    );

    const filterOptions = [
        { id: 'all',       label: 'All' },
        { id: 'scheduled', label: 'Scheduled' },
        { id: 'visited',   label: 'Visited' },
        { id: 'quoted',    label: 'Quoted' },
    ];

    if (loading) return <div className="p-10 text-center font-black text-gray-400 uppercase tracking-widest text-xs animate-pulse">Loading Estimates...</div>;

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4 pt-20 lg:pt-4">

            {/* HEADER */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight uppercase">Estimates</h1>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Site visit scheduling & pricing</p>
                </div>
                {isAdmin && (
                    <button onClick={() => setShowForm(!showForm)}
                        className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${showForm ? 'bg-gray-200 text-gray-700' : 'bg-green-600 text-white shadow-lg shadow-green-100'}`}>
                        {showForm ? <X size={16}/> : <Plus size={16}/>}
                        {showForm ? 'Cancel' : 'New Estimate'}
                    </button>
                )}
            </div>

            {/* CREATE FORM */}
            {showForm && isAdmin && (
                <form onSubmit={handleCreate} className="bg-white border border-gray-100 rounded-[2.5rem] p-8 shadow-2xl space-y-6">
                    <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Schedule Site Visit</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-400 uppercase">Customer</label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                                <select required value={form.lead_id} onChange={e => setForm({...form, lead_id: e.target.value})}
                                    className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500 appearance-none">
                                    <option value="">Select Customer...</option>
                                    {leads.map(l => <option key={l.id} value={l.id}>{l.full_name} — {l.phone}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-400 uppercase">Assign Tech</label>
                            <select value={form.employee_id} onChange={e => setForm({...form, employee_id: e.target.value})}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                                <option value="">Unassigned</option>
                                {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-400 uppercase">Service Type</label>
                            <select required value={form.service_type} onChange={e => setForm({...form, service_type: e.target.value})}
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                                <option value="">Select Service...</option>
                                {SERVICE_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-400 uppercase">Visit Date</label>
                            <div className="relative">
                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                                <input type="date" required value={form.visit_date} onChange={e => setForm({...form, visit_date: e.target.value})}
                                    className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-gray-400 uppercase">Visit Time (optional)</label>
                            <div className="relative">
                                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                                <input type="time" value={form.visit_time} onChange={e => setForm({...form, visit_time: e.target.value})}
                                    className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                            </div>
                        </div>

                        <div className="space-y-1 md:col-span-2">
                            <label className="text-[10px] font-black text-gray-400 uppercase">Pre-visit Notes</label>
                            <textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})}
                                placeholder="Anything to know before the visit..."
                                className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500 min-h-[80px] resize-none"/>
                        </div>
                    </div>

                    <button type="submit" disabled={saving}
                        className="w-full py-4 bg-gray-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60">
                        {saving ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>} Schedule Visit
                    </button>
                </form>
            )}

            {/* FILTERS */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {filterOptions.map(opt => (
                    <button key={opt.id} onClick={() => setActiveFilter(opt.id)}
                        className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all ${
                            activeFilter === opt.id ? 'bg-gray-900 text-white shadow-md' : 'bg-white text-gray-400 border border-gray-100'
                        }`}>
                        {opt.label}
                        <span className="ml-1.5 opacity-60">
                            {opt.id === 'all' ? estimates.length : estimates.filter(e => e.status === opt.id).length}
                        </span>
                    </button>
                ))}
            </div>

            {/* LIST */}
            <div className="space-y-4">
                {filtered.length === 0 && (
                    <div className="bg-white rounded-[2.5rem] border border-dashed border-gray-200 p-20 text-center">
                        <ClipboardList className="mx-auto text-gray-200 mb-4" size={48}/>
                        <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">No estimates found</p>
                    </div>
                )}

                {filtered.map(est => (
                    <div key={est.id} className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm p-6 space-y-4">

                        {/* TOP ROW */}
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                                <h3 onClick={() => navigate(`/estimates/${est.id}`)} className="text-xl font-black text-gray-900 cursor-pointer hover:text-green-600 transition-colors">{est.lead?.full_name}</h3>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">{est.lead?.phone}</p>
                            </div>
                            <span className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase ${STATUS_COLORS[est.status] || 'bg-gray-100 text-gray-500'}`}>
                                {est.status}
                            </span>
                        </div>

                        {/* INFO PILLS */}
                        <div className="flex flex-wrap gap-3">
                            <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl text-[10px] font-black text-gray-600 uppercase">
                                <Calendar size={12}/> {est.visit_date}
                            </div>
                            {est.visit_time && (
                                <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl text-[10px] font-black text-gray-600 uppercase">
                                    <Clock size={12}/> {est.visit_time}
                                </div>
                            )}
                            <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl text-[10px] font-black text-gray-600 uppercase">
                                <FileText size={12}/> {est.service_type}
                            </div>
                            {est.employee && (
                                <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl text-[10px] font-black text-gray-600 uppercase">
                                    <User size={12}/> {est.employee.name}
                                </div>
                            )}
                            {est.estimated_price && (
                                <div className="flex items-center gap-2 bg-green-50 px-3 py-2 rounded-xl text-[10px] font-black text-green-700 uppercase">
                                    <DollarSign size={12}/> ${parseFloat(est.estimated_price).toLocaleString()}
                                </div>
                            )}
                        </div>

                        {est.notes && (
                            <p className="text-xs text-gray-500 font-medium italic bg-gray-50 px-4 py-3 rounded-xl">"{est.notes}"</p>
                        )}

                        {est.scope_of_work && (
                            <p className="text-xs text-gray-700 font-medium bg-blue-50 px-4 py-3 rounded-xl">{est.scope_of_work}</p>
                        )}

                        {/* AFTER-VISIT FORM */}
                        {visitingId === est.id && (
                            <div className="border-t pt-4 space-y-3">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Fill Visit Results</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="relative">
                                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                                        <input type="number" placeholder="Estimated Price"
                                            value={visitForm.estimated_price}
                                            onChange={e => setVisitForm({...visitForm, estimated_price: e.target.value})}
                                            className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-black text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                                    </div>
                                    <textarea placeholder="Scope of work / services needed..."
                                        value={visitForm.scope_of_work}
                                        onChange={e => setVisitForm({...visitForm, scope_of_work: e.target.value})}
                                        className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500 resize-none min-h-[80px]"/>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => handleSaveVisit(est.id)} disabled={savingVisit}
                                        className="flex-1 py-3 bg-green-600 text-white rounded-xl font-black text-[10px] uppercase flex items-center justify-center gap-2 disabled:opacity-60">
                                        {savingVisit ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>} Save Visit
                                    </button>
                                    <button onClick={() => setVisitingId(null)}
                                        className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-xl font-black text-[10px] uppercase">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* ACTION BUTTONS */}
                        {visitingId !== est.id && (
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-50">
                                {est.status === 'scheduled' && (
                                    <button onClick={() => openVisitForm(est)}
                                        className="flex items-center gap-2 px-4 py-2.5 bg-yellow-50 text-yellow-700 rounded-xl font-black text-[10px] uppercase hover:bg-yellow-100 transition-all">
                                        <Check size={13}/> Mark Visited
                                    </button>
                                )}
                                {est.status === 'visited' && (
                                    <button onClick={() => openVisitForm(est)}
                                        className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 text-blue-600 rounded-xl font-black text-[10px] uppercase hover:bg-blue-100 transition-all">
                                        <Pencil size={13}/> Edit Results
                                    </button>
                                )}
                                {est.status === 'visited' && est.estimated_price && isAdmin && (
                                    <button onClick={() => handleCreateQuote(est)}
                                        className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-xl font-black text-[10px] uppercase hover:bg-green-700 transition-all shadow-lg shadow-green-100">
                                        <FileText size={13}/> Create Quote
                                    </button>
                                )}
                                {isAdmin && (
                                    deletingId === est.id ? (
                                        <div className="flex gap-2 ml-auto">
                                            <button onClick={() => handleDelete(est.id)} className="px-4 py-2.5 bg-red-500 text-white rounded-xl font-black text-[10px] uppercase">Confirm</button>
                                            <button onClick={() => setDeletingId(null)} className="px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-black text-[10px] uppercase">Cancel</button>
                                        </div>
                                    ) : (
                                        <button onClick={() => setDeletingId(est.id)} className="ml-auto p-2.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                                            <Trash2 size={16}/>
                                        </button>
                                    )
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
