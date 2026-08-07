import React, { useState, useEffect } from 'react';
import { 
    DollarSign, Calendar, Briefcase, TrendingUp, 
    Users, Search, ChevronLeft, ChevronRight, AlertCircle,
    Plus, Pencil, Trash2, X, Check, Loader2
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function Earnings() {
    const { user } = useAuth();
    const [earnings, setEarnings]     = useState([]);
    const [pagination, setPagination] = useState(null);
    const [stats, setStats]           = useState({ total: 0, count: 0 });
    const [loading, setLoading]       = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage]             = useState(1);
    const [allUsers, setAllUsers]     = useState([]);

    const [showAdd, setShowAdd] = useState(false);
    const [addForm, setAddForm] = useState({ user_id: '', type: 'Project Commission', amount: '', job_id: '', earned_at: new Date().toISOString().split('T')[0] });
    const [saving, setSaving]   = useState(false);

    const [editingId, setEditingId]   = useState(null);
    const [editForm, setEditForm]     = useState({});
    const [savingEdit, setSavingEdit] = useState(false);

    const isAdmin = user?.role === 'super_admin';

    useEffect(() => { fetchEarnings(); }, [page, isAdmin]);
    useEffect(() => { if (isAdmin) fetchUsers(); }, [isAdmin]);

    const fetchEarnings = async () => {
        setLoading(true);
        try {
            const endpoint = isAdmin ? `/earnings?page=${page}` : `/me/earnings?page=${page}`;
            const res = await api.get(endpoint);
            const raw = res.data;

            // Handle both paginated {data:[]} and plain array []
            let dataArray = [];
            if (Array.isArray(raw)) {
                dataArray = raw;
            } else if (Array.isArray(raw.data)) {
                dataArray = raw.data;
            }

            setEarnings(dataArray);
            setPagination(Array.isArray(raw) ? null : raw);
            const total = dataArray.reduce((sum, item) => sum + parseFloat(item.amount || 0), 0);
            setStats({
                total: raw.total_sum || total,
                count: raw.total || dataArray.length,
            });
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchUsers = async () => {
        try {
            const res = await api.get('/users');
            setAllUsers(res.data.filter(u => u.role !== 'super_admin'));
        } catch (err) { console.error(err); }
    };

    const handleAdd = async () => {
        if (!addForm.user_id || !addForm.amount) return alert('User and amount are required.');
        setSaving(true);
        try {
            const res = await api.post('/earnings', {
                ...addForm,
                amount: parseFloat(addForm.amount),
                job_id: addForm.job_id || null,
                earned_at: new Date(addForm.earned_at).toISOString(),
            });
            setEarnings(prev => [res.data, ...prev]);
            setStats(prev => ({ total: prev.total + parseFloat(addForm.amount), count: prev.count + 1 }));
            setAddForm({ user_id: '', type: 'Project Commission', amount: '', job_id: '', earned_at: new Date().toISOString().split('T')[0] });
            setShowAdd(false);
        } catch (err) { alert(err.response?.data?.message || 'Failed to add earning.'); }
        finally { setSaving(false); }
    };

    const startEdit = (entry) => {
        setEditingId(entry.id);
        setEditForm({
            type:      entry.type,
            amount:    entry.amount,
            earned_at: (entry.earned_at || entry.created_at || '').split('T')[0],
        });
    };

    const handleEditSave = async (id) => {
        setSavingEdit(true);
        try {
            const res = await api.patch(`/earnings/${id}`, {
                type:      editForm.type,
                amount:    parseFloat(editForm.amount),
                earned_at: new Date(editForm.earned_at).toISOString(),
            });
            setEarnings(prev => prev.map(e => e.id === id ? { ...e, ...res.data } : e));
            setEditingId(null);
        } catch (err) { alert(err.response?.data?.message || 'Failed to update.'); }
        finally { setSavingEdit(false); }
    };

    const handleDelete = async (id, amount) => {
        if (!window.confirm('Delete this earning record?')) return;
        try {
            await api.delete(`/earnings/${id}`);
            setEarnings(prev => prev.filter(e => e.id !== id));
            setStats(prev => ({ total: prev.total - parseFloat(amount), count: prev.count - 1 }));
        } catch (err) { alert('Failed to delete.'); }
    };

    const filteredEarnings = Array.isArray(earnings) ? earnings.filter(item =>
        item.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.type?.toLowerCase().includes(searchTerm.toLowerCase())
    ) : [];

    if (loading && page === 1) return (
        <div className="flex flex-col items-center justify-center p-20 space-y-4">
            <div className="w-12 h-12 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="font-black text-gray-400 uppercase tracking-widest text-xs">Loading Financial Records...</p>
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto pb-20 px-4">
            <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 pt-6">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 tracking-tight">
                        {isAdmin ? 'Financial Overview' : 'My Earnings'}
                    </h1>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                        {isAdmin ? 'System-wide payout tracking' : 'Your performance commissions'}
                    </p>
                </div>
                <div className="flex gap-3">
                    {isAdmin && (
                        <div className="relative">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16}/>
                            <input type="text" placeholder="Filter by tech or type..."
                                className="pl-12 pr-6 py-3 bg-white border border-gray-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-green-500 outline-none w-full md:w-64 shadow-sm"
                                onChange={e => setSearchTerm(e.target.value)}/>
                        </div>
                    )}
                    {isAdmin && (
                        <button onClick={() => setShowAdd(!showAdd)}
                            className={`px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2 ${showAdd ? 'bg-red-50 text-red-500 border border-red-100' : 'bg-green-600 text-white shadow-lg shadow-green-100'}`}>
                            {showAdd ? <X size={16}/> : <><Plus size={16}/> Add</>}
                        </button>
                    )}
                </div>
            </header>

            {showAdd && isAdmin && (
                <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm p-8 mb-8">
                    <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-6">Add Earning Record</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <select value={addForm.user_id} onChange={e => setAddForm({...addForm, user_id: e.target.value})}
                            className="bg-gray-50 px-4 py-3 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                            <option value="">Select Technician</option>
                            {allUsers.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                        </select>
                        <input type="text" placeholder="Type (e.g. Project Commission)"
                            value={addForm.type} onChange={e => setAddForm({...addForm, type: e.target.value})}
                            className="bg-gray-50 px-4 py-3 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                        <input type="number" placeholder="Amount"
                            value={addForm.amount} onChange={e => setAddForm({...addForm, amount: e.target.value})}
                            className="bg-gray-50 px-4 py-3 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                        <input type="number" placeholder="Job ID (optional)"
                            value={addForm.job_id} onChange={e => setAddForm({...addForm, job_id: e.target.value})}
                            className="bg-gray-50 px-4 py-3 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                        <input type="date" value={addForm.earned_at} onChange={e => setAddForm({...addForm, earned_at: e.target.value})}
                            className="bg-gray-50 px-4 py-3 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500"/>
                    </div>
                    <button onClick={handleAdd} disabled={saving}
                        className="w-full py-4 bg-gray-900 text-white rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60">
                        {saving ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>} Save Earning
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                <div className="md:col-span-2 bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-10"><TrendingUp size={120}/></div>
                    <div className="relative z-10">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Amount</p>
                        <h2 className="text-5xl font-black">${parseFloat(stats.total).toFixed(2)}</h2>
                    </div>
                </div>
                <div className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-sm flex flex-col justify-center">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Transactions</p>
                    <h2 className="text-4xl font-black text-gray-900">{stats.count}</h2>
                </div>
            </div>

            <div className="space-y-4">
                <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-4">Ledger Entries</h3>

                {filteredEarnings.length === 0 ? (
                    <div className="bg-white p-20 rounded-[3rem] text-center border border-dashed border-gray-200 flex flex-col items-center">
                        <AlertCircle className="text-gray-200 mb-4" size={48}/>
                        <p className="text-xs font-black text-gray-300 uppercase tracking-widest">No data available</p>
                    </div>
                ) : (
                    <div className="grid gap-3">
                        {filteredEarnings.map(entry => (
                            <div key={entry.id} className="bg-white p-5 rounded-[2rem] border border-gray-100 shadow-sm hover:border-green-400 transition-all">
                                {editingId === entry.id ? (
                                    <div className="flex flex-wrap gap-3 items-center">
                                        <input type="text" value={editForm.type}
                                            onChange={e => setEditForm({...editForm, type: e.target.value})}
                                            className="flex-1 min-w-[140px] bg-gray-50 px-3 py-2 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"/>
                                        <input type="number" value={editForm.amount}
                                            onChange={e => setEditForm({...editForm, amount: e.target.value})}
                                            className="w-32 bg-gray-50 px-3 py-2 rounded-xl text-sm font-black outline-none focus:ring-2 focus:ring-green-500"/>
                                        <input type="date" value={editForm.earned_at}
                                            onChange={e => setEditForm({...editForm, earned_at: e.target.value})}
                                            className="bg-gray-50 px-3 py-2 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"/>
                                        <button onClick={() => handleEditSave(entry.id)} disabled={savingEdit}
                                            className="p-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all disabled:opacity-60">
                                            {savingEdit ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>}
                                        </button>
                                        <button onClick={() => setEditingId(null)}
                                            className="p-2.5 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200 transition-all">
                                            <X size={14}/>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isAdmin ? 'bg-blue-50 text-blue-600' : 'bg-green-50 text-green-600'}`}>
                                                {isAdmin ? <Users size={20}/> : <DollarSign size={20}/>}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h4 className="font-black text-gray-900 uppercase text-[11px] tracking-tight">{entry.type}</h4>
                                                    {isAdmin && (
                                                        <span className="bg-blue-100 text-blue-700 text-[8px] px-2 py-0.5 rounded-md font-black uppercase">
                                                            {entry.user?.name || 'Unknown'}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3 mt-0.5">
                                                    <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1">
                                                        <Calendar size={12}/> {new Date(entry.earned_at || entry.created_at).toLocaleDateString()}
                                                    </span>
                                                    {entry.job_id && (
                                                        <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                                            <Briefcase size={12}/> Job #{entry.job_id}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="text-right">
                                                <p className="text-lg font-black text-gray-900">+${parseFloat(entry.amount).toFixed(2)}</p>
                                                <p className="text-[8px] font-black text-green-500 uppercase tracking-widest">Verified</p>
                                            </div>
                                            {isAdmin && (
                                                <div className="flex gap-2">
                                                    <button onClick={() => startEdit(entry)}
                                                        className="p-2 text-gray-300 hover:text-blue-500 hover:bg-blue-50 rounded-xl transition-all">
                                                        <Pencil size={14}/>
                                                    </button>
                                                    <button onClick={() => handleDelete(entry.id, entry.amount)}
                                                        className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                                                        <Trash2 size={14}/>
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {pagination?.last_page > 1 && (
                    <div className="flex items-center justify-center gap-4 mt-8">
                        <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                            className="p-3 rounded-2xl bg-white border border-gray-100 disabled:opacity-20 hover:bg-gray-50 transition-colors">
                            <ChevronLeft size={20}/>
                        </button>
                        <span className="text-[10px] font-black uppercase tracking-tighter">Page {page} / {pagination.last_page}</span>
                        <button disabled={page === pagination.last_page} onClick={() => setPage(p => p + 1)}
                            className="p-3 rounded-2xl bg-white border border-gray-100 disabled:opacity-20 hover:bg-gray-50 transition-colors">
                            <ChevronRight size={20}/>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
