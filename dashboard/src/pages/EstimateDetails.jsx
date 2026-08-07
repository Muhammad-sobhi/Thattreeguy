import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
    ArrowLeft, Calendar, Clock, User, FileText, DollarSign,
    Check, X, Loader2, Pencil, Trash2, CheckCircle
} from 'lucide-react';

const SERVICE_TYPES = [
    'Tree Removal', 'Tree Trimming', 'Stump Grinding', 'Tree Planting',
    'Emergency Service', 'Lot Clearing', 'Crown Reduction',
    'Cable & Bracing', 'Tree Health Assessment', 'Other',
];

const STATUS_COLORS = {
    scheduled: 'bg-blue-100 text-blue-700',
    visited:   'bg-yellow-100 text-yellow-700',
    quoted:    'bg-green-100 text-green-700',
};

export default function EstimateDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isAdmin = user?.role === 'super_admin';

    const [estimate, setEstimate] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [form, setForm] = useState({
        visit_date: '', visit_time: '', service_type: '',
        employee_id: '', notes: '', estimated_price: '', scope_of_work: '', status: ''
    });

    useEffect(() => { fetchData(); }, [id]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [estRes, usersRes] = await Promise.all([
                api.get(`/estimates/${id}`),
                isAdmin ? api.get('/users') : Promise.resolve({ data: [] }),
            ]);
            const est = estRes.data;
            setEstimate(est);
            setEmployees((usersRes.data || []).filter(u => u.role !== 'super_admin'));
            setForm({
                visit_date:       est.visit_date       || '',
                visit_time:       est.visit_time       || '',
                service_type:     est.service_type     || '',
                employee_id:      est.employee_id      || '',
                notes:            est.notes            || '',
                estimated_price:  est.estimated_price  || '',
                scope_of_work:    est.scope_of_work    || '',
                status:           est.status           || 'scheduled',
            });
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await api.patch(`/estimates/${id}`, {
                ...form,
                estimated_price: form.estimated_price ? parseFloat(form.estimated_price) : null,
                employee_id:     form.employee_id || null,
            });
            setEstimate(res.data);
            alert('Estimate updated successfully!');
        } catch (err) { alert(err.response?.data?.message || 'Failed to save.'); }
        finally { setSaving(false); }
    };

    const handleDelete = async () => {
        if (!window.confirm('Delete this estimate?')) return;
        setDeleting(true);
        try {
            await api.delete(`/estimates/${id}`);
            navigate('/estimates');
        } catch { alert('Failed to delete.'); }
        finally { setDeleting(false); }
    };

    const handleCreateQuote = () => {
        sessionStorage.setItem('estimate_prefill', JSON.stringify({
            lead_id:     estimate.lead_id,
            price:       estimate.estimated_price,
            description: estimate.scope_of_work,
            service:     estimate.service_type,
            estimate_id: estimate.id,
        }));
        navigate('/offers');
    };

    if (loading) return <div className="p-10 text-center font-black text-gray-400 uppercase tracking-widest text-xs animate-pulse">Loading...</div>;
    if (!estimate) return <div className="p-10 text-center font-black text-red-400">Estimate not found</div>;

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-20 px-4 pt-20 lg:pt-4">

            {/* TOP BAR */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <button onClick={() => navigate('/estimates')}
                    className="flex items-center gap-2 text-gray-400 hover:text-gray-900 font-black text-[10px] uppercase tracking-widest transition-colors">
                    <ArrowLeft size={16}/> Back to Estimates
                </button>
                <div className="flex items-center gap-3 flex-wrap">
                    {/* Create Quote — only if visited and has price */}
                    {estimate.status === 'visited' && estimate.estimated_price && isAdmin && (
                        <button onClick={handleCreateQuote}
                            className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-2xl font-black text-[10px] uppercase shadow-lg hover:bg-green-700 transition-all">
                            <FileText size={14}/> Create Quote
                        </button>
                    )}
                    {isAdmin && (
                        <button onClick={handleDelete} disabled={deleting}
                            className="p-3 bg-red-50 text-red-500 rounded-2xl hover:bg-red-500 hover:text-white transition-all">
                            {deleting ? <Loader2 size={18} className="animate-spin"/> : <Trash2 size={18}/>}
                        </button>
                    )}
                </div>
            </div>

            {/* CUSTOMER CARD */}
            <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-4xl font-black text-gray-900 tracking-tight">{estimate.lead?.full_name}</h1>
                        <p className="text-sm font-bold text-gray-400 mt-1">{estimate.lead?.phone}</p>
                        {estimate.lead?.address && (
                            <p className="text-xs font-bold text-gray-400 mt-1 uppercase">{estimate.lead?.address}</p>
                        )}
                    </div>
                    <span className={`px-4 py-2 rounded-full text-[9px] font-black uppercase ${STATUS_COLORS[estimate.status] || 'bg-gray-100 text-gray-500'}`}>
                        {estimate.status}
                    </span>
                </div>
            </div>

            {/* EDIT FORM */}
            <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 space-y-6">
                <div className="flex items-center justify-between">
                    <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Estimate Details</h3>
                    <span className="text-[10px] font-black text-gray-300 uppercase">#EST-{estimate.id}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                    {/* Status */}
                    <div className="space-y-1 md:col-span-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Status</label>
                        <div className="flex gap-2 flex-wrap">
                            {['scheduled', 'visited', 'quoted'].map(s => (
                                <button key={s} type="button" onClick={() => setForm({...form, status: s})}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
                                        form.status === s ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-100 text-gray-400 hover:border-gray-300'
                                    }`}>{s}</button>
                            ))}
                        </div>
                    </div>

                    {/* Service Type */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Service Type</label>
                        <select value={form.service_type} onChange={e => setForm({...form, service_type: e.target.value})}
                            className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                            <option value="">Select Service...</option>
                            {SERVICE_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    {/* Assign Tech */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Assigned Tech</label>
                        <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                            <select value={form.employee_id} onChange={e => setForm({...form, employee_id: e.target.value})}
                                className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                                <option value="">Unassigned</option>
                                {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Visit Date */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Visit Date</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                            <input type="date" value={form.visit_date}
                                onChange={e => setForm({...form, visit_date: e.target.value})}
                                className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                        </div>
                    </div>

                    {/* Visit Time */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Visit Time</label>
                        <div className="relative">
                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                            <input type="time" value={form.visit_time}
                                onChange={e => setForm({...form, visit_time: e.target.value})}
                                className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                        </div>
                    </div>

                    {/* Pre-visit Notes */}
                    <div className="space-y-1 md:col-span-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Pre-visit Notes</label>
                        <textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})}
                            placeholder="Anything to know before the visit..."
                            className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500 min-h-[80px] resize-none"/>
                    </div>

                    {/* Estimated Price */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Estimated Price</label>
                        <div className="relative">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14}/>
                            <input type="number" value={form.estimated_price}
                                onChange={e => setForm({...form, estimated_price: e.target.value})}
                                placeholder="0.00"
                                className="w-full pl-9 pr-4 py-3 bg-gray-50 rounded-xl font-black text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                        </div>
                    </div>

                    {/* Scope of Work */}
                    <div className="space-y-1 md:col-span-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase">Scope of Work</label>
                        <textarea value={form.scope_of_work} onChange={e => setForm({...form, scope_of_work: e.target.value})}
                            placeholder="Services needed, details observed during visit..."
                            className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500 min-h-[100px] resize-none"/>
                    </div>
                </div>

                <button onClick={handleSave} disabled={saving}
                    className="w-full py-4 bg-gray-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60 hover:bg-green-700 transition-all">
                    {saving ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>} Save Changes
                </button>
            </div>
        </div>
    );
}
