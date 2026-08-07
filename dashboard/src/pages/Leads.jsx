import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { 
  Search, Plus, UserPlus, Phone, Mail, 
  MapPin, X, Building2, ExternalLink, Pencil, Trash2
} from 'lucide-react';

// ── CRITICAL: LeadForm must be OUTSIDE the Leads component ──
const LeadForm = ({ data, setData, onSubmit, onCancel, title }) => {
    const serviceOptions = [
        "Tree Removal",
        "Tree Trimming",
        "Stump Grinding",
        "Tree Planting",
        "Emergency Service",
        "Lot Clearing",
        "Crown Reduction",
        "Cable & Bracing",
        "Tree Health Assessment",
        "Other"
    ];

    return (
        <form onSubmit={onSubmit} className="bg-white p-5 md:p-8 rounded-2xl md:rounded-3xl border border-blue-50 shadow-xl">
            <div className="flex justify-between items-center mb-5">
                <h3 className="font-black text-gray-900 uppercase text-sm tracking-widest">{title}</h3>
                <button type="button" onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100">
                    <X size={18}/>
                </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
                <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">Full Name *</label>
                    <input required value={data.full_name || ''} onChange={e => setData({...data, full_name: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">Phone *</label>
                    <input required value={data.phone || ''} onChange={e => setData({...data, phone: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">City *</label>
                    <input required value={data.city || ''} onChange={e => setData({...data, city: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">Service Type *</label>
                    <select 
                        required 
                        value={data.service_type || ''} 
                        onChange={e => setData({...data, service_type: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm appearance-none cursor-pointer"
                    >
                        <option value="" disabled>Select Service...</option>
                        {serviceOptions.map(option => (
                            <option key={option} value={option}>{option}</option>
                        ))}
                    </select>
                </div>
                <div className="md:col-span-2 space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">Email</label>
                    <input type="email" value={data.email || ''} onChange={e => setData({...data, email: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm"/>
                </div>
                <div className="md:col-span-3 space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">Address</label>
                    <input value={data.address || ''} onChange={e => setData({...data, address: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm" placeholder="Street address..."/>
                </div>
                <div className="md:col-span-3 space-y-1">
                    <label className="text-[10px] font-black uppercase text-gray-400">Project Description</label>
                    <textarea rows={2} value={data.description || ''} onChange={e => setData({...data, description: e.target.value})}
                        className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 font-semibold text-sm" placeholder="Project details..."/>
                </div>
            </div>
            <div className="mt-5 flex justify-end gap-3">
                <button type="button" onClick={onCancel} className="px-6 py-2.5 rounded-xl border border-gray-200 font-black text-xs uppercase text-gray-500 hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-8 py-2.5 bg-gray-900 text-white rounded-xl font-black text-xs uppercase tracking-widest">Save</button>
            </div>
        </form>
    );
};

export default function Leads() {
    const [leads, setLeads] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [editingLead, setEditingLead] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const emptyLead = { full_name: '', email: '', phone: '', city: '', address: '', service_type: '', description: '' };
    const [newLead, setNewLead] = useState(emptyLead);

    useEffect(() => { fetchLeads(); }, []);

    const fetchLeads = async () => {
        try {
            const res = await api.get('/leads');
            setLeads(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateLead = async (e) => {
        e.preventDefault();
        try {
            const res = await api.post('/leads', newLead);
            setLeads([res.data.lead ?? res.data, ...leads]);
            setShowForm(false);
            setNewLead(emptyLead);
        } catch (err) {
            alert(err.response?.data?.message || "Error creating lead.");
        }
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            await api.patch(`/leads/${editingLead.id}`, editingLead);
            await fetchLeads();
            setEditingLead(null);
        } catch (err) {
            alert(err.response?.data?.message || "Error updating lead.");
        }
    };

    const handleDelete = async (id) => {
        try {
            await api.delete(`/leads/${id}`);
            setLeads(leads.filter(l => l.id !== id));
            setDeletingId(null);
        } catch (err) {
            alert(err.response?.data?.message || "Error deleting lead.");
        }
    };

    const filteredLeads = leads.filter(lead =>
        lead.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.phone?.includes(searchTerm)
    );

    return (
        <div className="p-4 md:p-8 pt-20 lg:pt-8 space-y-6 max-w-7xl mx-auto pb-20">

            {/* HEADER */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">Leads & Customers</h2>
                    <p className="text-gray-500 text-sm">Capture new inquiries and manage contacts.</p>
                </div>
                <button
                    onClick={() => { setShowForm(!showForm); setEditingLead(null); }}
                    className={`w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold transition-all ${
                        showForm ? 'bg-gray-100 text-gray-600' : 'bg-green-600 text-white shadow-lg'
                    }`}
                >
                    {showForm ? <X size={20}/> : <UserPlus size={20}/>}
                    {showForm ? 'Cancel' : 'Add New Lead'}
                </button>
            </div>

            {/* CREATE FORM */}
            {showForm && !editingLead && (
                <LeadForm
                    title="New Lead"
                    data={newLead}
                    setData={setNewLead}
                    onSubmit={handleCreateLead}
                    onCancel={() => setShowForm(false)}
                />
            )}

            {/* EDIT FORM */}
            {editingLead && (
                <LeadForm
                    title={`Editing — ${editingLead.full_name}`}
                    data={editingLead}
                    setData={setEditingLead}
                    onSubmit={handleEditSave}
                    onCancel={() => setEditingLead(null)}
                />
            )}

            {/* SEARCH */}
            <div className="relative w-full max-w-md">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18}/>
                <input
                    type="text" placeholder="Search by name or phone..."
                    className="w-full pl-12 pr-4 py-3.5 bg-white border border-gray-100 rounded-2xl shadow-sm outline-none focus:ring-2 focus:ring-green-500 font-medium"
                    value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                />
            </div>

            {/* TABLE — Desktop */}
            <div className="hidden md:block bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-100">
                        <tr>
                            <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400">Customer & City</th>
                            <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400">Service</th>
                            <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400">Contact</th>
                            <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {loading ? (
                            <tr><td colSpan="4" className="p-10 text-center text-gray-400 font-bold uppercase text-[10px] animate-pulse tracking-widest">Loading...</td></tr>
                        ) : filteredLeads.map(lead => (
                            <tr key={lead.id} className="hover:bg-gray-50/50 transition-colors group">
                                <td className="px-6 py-4">
                                    <div className="font-bold text-gray-900">{lead.full_name}</div>
                                    <div className="text-xs text-gray-400 flex items-center gap-1 font-medium italic"><Building2 size={10}/> {lead.city}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-[11px] font-black uppercase">{lead.service_type}</span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex flex-col text-xs font-bold text-gray-600">
                                        <span>{lead.phone}</span>
                                        <span className="text-gray-400 font-normal">{lead.email || 'No email'}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center justify-end gap-2">
                                        {deletingId === lead.id ? (
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] text-red-500 font-black uppercase">Sure?</span>
                                                <button onClick={() => handleDelete(lead.id)} className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-[10px] font-black uppercase hover:bg-red-600">Delete</button>
                                                <button onClick={() => setDeletingId(null)} className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-[10px] font-black uppercase">Cancel</button>
                                            </div>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => { setEditingLead({...lead}); setShowForm(false); window.scrollTo({top:0,behavior:'smooth'}); }}
                                                    className="p-2 text-gray-300 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                                                >
                                                    <Pencil size={15}/>
                                                </button>
                                                <button
                                                    onClick={() => setDeletingId(lead.id)}
                                                    className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                >
                                                    <Trash2 size={15}/>
                                                </button>
                                                <Link to={`/leads/${lead.id}`}
                                                    className="bg-gray-50 group-hover:bg-gray-900 group-hover:text-white px-4 py-2 rounded-lg transition-all text-gray-400 font-bold text-xs uppercase inline-block">
                                                    View
                                                </Link>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* CARDS — Mobile */}
            <div className="grid grid-cols-1 gap-4 md:hidden">
                {loading ? (
                    <div className="p-10 text-center text-gray-400 uppercase text-[10px] font-black animate-pulse tracking-widest">Loading...</div>
                ) : filteredLeads.map(lead => (
                    <div key={lead.id} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <h3 className="font-black text-gray-900 text-lg tracking-tight">{lead.full_name}</h3>
                                <div className="flex items-center gap-1 text-gray-500 text-xs font-bold uppercase"><MapPin size={12}/> {lead.city}</div>
                            </div>
                            <span className="px-2 py-1 bg-green-50 text-green-700 rounded-md text-[9px] font-black uppercase tracking-wider">{lead.service_type}</span>
                        </div>
                        <div className="space-y-2 mb-4">
                            <div className="flex items-center gap-3 text-gray-600 text-sm font-bold"><Phone size={14} className="text-gray-300"/>{lead.phone}</div>
                            <div className="flex items-center gap-3 text-gray-600 text-sm font-medium"><Mail size={14} className="text-gray-300"/><span className="truncate">{lead.email || 'No Email'}</span></div>
                        </div>
                        <div className="flex gap-2">
                            {deletingId === lead.id ? (
                                <div className="flex-1 flex gap-2">
                                    <button onClick={() => handleDelete(lead.id)} className="flex-1 py-2 bg-red-500 text-white rounded-xl font-black text-xs uppercase">Confirm</button>
                                    <button onClick={() => setDeletingId(null)} className="flex-1 py-2 bg-gray-100 text-gray-600 rounded-xl font-black text-xs uppercase">Cancel</button>
                                </div>
                            ) : (
                                <>
                                    <button onClick={() => { setEditingLead({...lead}); setShowForm(false); window.scrollTo({top:0,behavior:'smooth'}); }}
                                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-50 text-blue-600 rounded-xl font-black text-xs uppercase">
                                        <Pencil size={13}/> Edit
                                    </button>
                                    <button onClick={() => setDeletingId(lead.id)}
                                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-red-50 text-red-500 rounded-xl font-black text-xs uppercase">
                                        <Trash2 size={13}/> Delete
                                    </button>
                                    <Link to={`/leads/${lead.id}`}
                                        className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gray-900 text-white rounded-xl font-black text-xs uppercase">
                                        View <ExternalLink size={13}/>
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {filteredLeads.length === 0 && !loading && (
                <div className="text-center py-20 text-gray-300 font-bold uppercase text-[10px] tracking-widest">No Leads Found</div>
            )}
        </div>
    );
}
