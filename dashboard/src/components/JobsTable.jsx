import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { 
    Calendar, User, DollarSign, ChevronRight, UserCheck, 
    Phone, MessageSquare, Pencil, X, Check, Loader2, Clock, Send
} from 'lucide-react';

export default function JobsTable({ jobs, onRequestStory, onJobUpdated }) {
    const navigate = useNavigate();
    const { user } = useAuth();
    const isAdmin = user?.role === 'super_admin';

    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [employees, setEmployees] = useState([]);
    const [sendingConfirm, setSendingConfirm] = useState(null);

    useEffect(() => {
        if (isAdmin) {
            api.get('/users').then(res => {
                setEmployees(res.data.filter(u => u.role !== 'super_admin'));
            }).catch(console.error);
        }
    }, [isAdmin]);

    const startEdit = (job) => {
        setEditingId(job.id);
        setEditForm({
            scheduled_date: job.scheduled_date || '',
            scheduled_time: job.scheduled_time || '',
            price:          job.price || '',
            status:         job.status || 'pending',
            employee_id:    job.employees?.[0]?.id || '',
        });
    };

    const handleSave = async (jobId) => {
        setSaving(true);
        try {
            await api.put(`/jobs/${jobId}`, {
                scheduled_date: editForm.scheduled_date,
                scheduled_time: editForm.scheduled_time || null,
                price:          parseFloat(editForm.price),
                status:         editForm.status,
                employee_id:    editForm.employee_id || null,
            });
            setEditingId(null);
            if (onJobUpdated) onJobUpdated();
        } catch { alert('Failed to save changes.'); }
        finally { setSaving(false); }
    };

    const handleSendConfirmation = async (job) => {
        if (!window.confirm(`Send confirmation email to ${job.lead?.full_name}?`)) return;
        setSendingConfirm(job.id);
        try {
            await api.post(`/jobs/${job.id}/send-confirmation`);
            alert('Confirmation email sent successfully!');
        } catch (err) { alert(err.response?.data?.message || 'Failed to send confirmation.'); }
        finally { setSendingConfirm(null); }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'completed': return 'bg-green-100 text-green-700';
            case 'pending':   return 'bg-blue-100 text-blue-700';
            case 'paid':      return 'bg-purple-100 text-purple-700';
            default:          return 'bg-gray-100 text-gray-700';
        }
    };

    return (
        <div className="w-full bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">

            {/* DESKTOP TABLE */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-gray-50 bg-gray-50/50">
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Customer</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Price</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Assigned Tech</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                            <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {jobs.map((job) => (
                            <React.Fragment key={job.id}>
                                <tr className="hover:bg-gray-50/50 transition-colors group">
                                    <td className="px-6 py-4 cursor-pointer" onClick={() => navigate(`/jobs/${job.id}`)}>
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                                                <User size={18}/>
                                            </div>
                                            <div>
                                                <div className="font-bold text-gray-900">{job.lead?.full_name || 'Manual Entry'}</div>
                                                <div className="text-xs text-gray-500">{job.lead?.phone || 'No phone'}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-gray-600">
                                            <Calendar size={14} className="text-gray-400"/>
                                            {job.scheduled_date ? new Date(job.scheduled_date).toLocaleDateString() : 'TBD'}
                                        </div>
                                        {job.scheduled_time && (
                                            <div className="flex items-center gap-1 text-[10px] text-green-600 font-bold mt-0.5">
                                                <Clock size={10}/> {job.scheduled_time}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-1 text-sm font-bold text-gray-900">
                                            <DollarSign size={14} className="text-gray-400"/>
                                            {Number(job.price).toLocaleString()}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {job.employees?.[0] ? (
                                            <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 rounded-full w-fit">
                                                <UserCheck size={14}/>
                                                <span className="text-xs font-bold uppercase tracking-tight">{job.employees[0].name}</span>
                                            </div>
                                        ) : (
                                            <span className="text-xs font-bold text-gray-300 uppercase italic">Unassigned</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusColor(job.status)}`}>
                                            {job.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            {/* Confirmation email — only if date AND time are set */}
                                            {job.scheduled_date && job.scheduled_time && isAdmin && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleSendConfirmation(job); }}
                                                    disabled={sendingConfirm === job.id}
                                                    className="p-2 bg-teal-50 text-teal-600 rounded-xl hover:bg-teal-600 hover:text-white transition-all disabled:opacity-50"
                                                    title="Send Appointment Confirmation">
                                                    {sendingConfirm === job.id ? <Loader2 size={15} className="animate-spin"/> : <Send size={15}/>}
                                                </button>
                                            )}
                                            {job.status === 'completed' && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); onRequestStory(job.lead_id); }}
                                                    className="p-2 bg-green-50 text-green-600 rounded-xl hover:bg-green-600 hover:text-white transition-all"
                                                    title="Send Testimonial Request">
                                                    <MessageSquare size={15}/>
                                                </button>
                                            )}
                                            {isAdmin && (
                                                <button onClick={() => editingId === job.id ? setEditingId(null) : startEdit(job)}
                                                    className="p-2 text-gray-300 hover:text-blue-500 hover:bg-blue-50 rounded-xl transition-all">
                                                    {editingId === job.id ? <X size={15}/> : <Pencil size={15}/>}
                                                </button>
                                            )}
                                            <button onClick={() => navigate(`/jobs/${job.id}`)} className="text-gray-300 group-hover:text-green-500">
                                                <ChevronRight size={20}/>
                                            </button>
                                        </div>
                                    </td>
                                </tr>

                                {/* INLINE EDIT ROW */}
                                {editingId === job.id && (
                                    <tr className="bg-blue-50/40">
                                        <td colSpan={6} className="px-6 py-5">
                                            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
                                                <div className="space-y-1">
                                                    <label className="text-[9px] font-black text-gray-400 uppercase">Date</label>
                                                    <input type="date" value={editForm.scheduled_date}
                                                        onChange={e => setEditForm({...editForm, scheduled_date: e.target.value})}
                                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"/>
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[9px] font-black text-gray-400 uppercase">Time</label>
                                                    <input type="time" value={editForm.scheduled_time}
                                                        onChange={e => setEditForm({...editForm, scheduled_time: e.target.value})}
                                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"/>
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[9px] font-black text-gray-400 uppercase">Price</label>
                                                    <div className="relative">
                                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-black text-sm">$</span>
                                                        <input type="number" value={editForm.price}
                                                            onChange={e => setEditForm({...editForm, price: e.target.value})}
                                                            className="w-full bg-white border border-gray-200 rounded-xl pl-7 pr-3 py-2 text-sm font-black outline-none focus:ring-2 focus:ring-green-500"/>
                                                    </div>
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[9px] font-black text-gray-400 uppercase">Status</label>
                                                    <select value={editForm.status}
                                                        onChange={e => setEditForm({...editForm, status: e.target.value})}
                                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-green-500">
                                                        <option value="pending">In Progress</option>
                                                        <option value="completed">Completed</option>
                                                        <option value="paid">Paid</option>
                                                    </select>
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-[9px] font-black text-gray-400 uppercase">Tech</label>
                                                    <select value={editForm.employee_id}
                                                        onChange={e => setEditForm({...editForm, employee_id: e.target.value})}
                                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-green-500">
                                                        <option value="">Unassigned</option>
                                                        {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                                                    </select>
                                                </div>
                                            </div>
                                            <div className="flex gap-2 mt-4">
                                                <button onClick={() => handleSave(job.id)} disabled={saving}
                                                    className="flex items-center gap-2 px-6 py-2.5 bg-green-600 text-white rounded-xl font-black text-[10px] uppercase hover:bg-green-700 transition-all disabled:opacity-60">
                                                    {saving ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>} Save Changes
                                                </button>
                                                <button onClick={() => setEditingId(null)}
                                                    className="px-6 py-2.5 bg-white border border-gray-200 text-gray-500 rounded-xl font-black text-[10px] uppercase hover:bg-gray-50 transition-all">
                                                    Cancel
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* MOBILE CARDS */}
            <div className="md:hidden divide-y divide-gray-50">
                {jobs.map((job) => (
                    <div key={job.id} className="p-5 space-y-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="font-black text-gray-900 text-lg tracking-tight">{job.lead?.full_name || 'Manual Entry'}</h3>
                                <div className="flex items-center gap-1 text-gray-500 text-xs font-bold mt-0.5">
                                    <Phone size={11}/> {job.lead?.phone || 'No phone'}
                                </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${getStatusColor(job.status)}`}>
                                {job.status}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <div className="bg-gray-50 rounded-xl p-2.5">
                                <p className="text-[9px] font-black uppercase text-gray-400 mb-1">Date</p>
                                <p className="text-xs font-bold text-gray-700">
                                    {job.scheduled_date ? new Date(job.scheduled_date).toLocaleDateString() : 'TBD'}
                                </p>
                                {job.scheduled_time && <p className="text-[9px] text-green-600 font-bold">{job.scheduled_time}</p>}
                            </div>
                            <div className="bg-gray-50 rounded-xl p-2.5">
                                <p className="text-[9px] font-black uppercase text-gray-400 mb-1">Price</p>
                                <p className="text-xs font-black text-gray-900">${Number(job.price).toLocaleString()}</p>
                            </div>
                            <div className="bg-gray-50 rounded-xl p-2.5">
                                <p className="text-[9px] font-black uppercase text-gray-400 mb-1">Tech</p>
                                <p className="text-xs font-bold text-gray-700 truncate">
                                    {job.employees?.[0]?.name || <span className="text-gray-300 italic">None</span>}
                                </p>
                            </div>
                        </div>

                        {editingId === job.id && (
                            <div className="bg-blue-50/50 rounded-2xl p-4 space-y-3 border border-blue-100">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Edit Job</p>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[9px] font-black text-gray-400 uppercase">Date</label>
                                        <input type="date" value={editForm.scheduled_date}
                                            onChange={e => setEditForm({...editForm, scheduled_date: e.target.value})}
                                            className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none"/>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black text-gray-400 uppercase">Time</label>
                                        <input type="time" value={editForm.scheduled_time}
                                            onChange={e => setEditForm({...editForm, scheduled_time: e.target.value})}
                                            className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none"/>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black text-gray-400 uppercase">Price</label>
                                        <input type="number" value={editForm.price}
                                            onChange={e => setEditForm({...editForm, price: e.target.value})}
                                            className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-black outline-none"/>
                                    </div>
                                    <div>
                                        <label className="text-[9px] font-black text-gray-400 uppercase">Status</label>
                                        <select value={editForm.status}
                                            onChange={e => setEditForm({...editForm, status: e.target.value})}
                                            className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none">
                                            <option value="pending">In Progress</option>
                                            <option value="completed">Completed</option>
                                            <option value="paid">Paid</option>
                                        </select>
                                    </div>
                                    <div className="col-span-2">
                                        <label className="text-[9px] font-black text-gray-400 uppercase">Tech</label>
                                        <select value={editForm.employee_id}
                                            onChange={e => setEditForm({...editForm, employee_id: e.target.value})}
                                            className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold outline-none">
                                            <option value="">Unassigned</option>
                                            {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => handleSave(job.id)} disabled={saving}
                                        className="flex-1 py-2.5 bg-green-600 text-white rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1">
                                        {saving ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>} Save
                                    </button>
                                    <button onClick={() => setEditingId(null)}
                                        className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-black text-xs uppercase">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="flex gap-2 flex-wrap">
                            {isAdmin && (
                                <button onClick={() => editingId === job.id ? setEditingId(null) : startEdit(job)}
                                    className="flex items-center justify-center gap-2 py-3 px-4 bg-blue-50 text-blue-600 rounded-xl font-black text-xs uppercase active:scale-95 transition-all">
                                    {editingId === job.id ? <X size={13}/> : <Pencil size={13}/>}
                                </button>
                            )}
                            {job.scheduled_date && job.scheduled_time && isAdmin && (
                                <button onClick={() => handleSendConfirmation(job)} disabled={sendingConfirm === job.id}
                                    className="flex items-center justify-center gap-2 py-3 px-4 bg-teal-50 text-teal-600 rounded-xl font-black text-xs uppercase active:scale-95 transition-all disabled:opacity-50"
                                    title="Send Confirmation">
                                    {sendingConfirm === job.id ? <Loader2 size={13} className="animate-spin"/> : <Send size={13}/>}
                                </button>
                            )}
                            {job.status === 'completed' && (
                                <button onClick={() => onRequestStory(job.lead_id)}
                                    className="flex items-center justify-center gap-2 py-3 px-4 bg-green-50 text-green-700 rounded-xl font-black text-xs uppercase active:scale-95 transition-all">
                                    <MessageSquare size={13}/>
                                </button>
                            )}
                            <button onClick={() => navigate(`/jobs/${job.id}`)}
                                className="flex-1 flex items-center justify-center gap-2 py-3 bg-gray-900 text-white rounded-xl font-black text-xs uppercase active:scale-95 transition-all">
                                View <ChevronRight size={13}/>
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {jobs.length === 0 && (
                <div className="px-6 py-20 text-center">
                    <p className="text-gray-400 font-bold uppercase text-[10px] tracking-widest">No projects found.</p>
                </div>
            )}
        </div>
    );
}
