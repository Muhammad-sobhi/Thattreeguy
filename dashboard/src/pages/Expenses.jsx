import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { 
    ArrowLeft, Trash2, Search, Check, Pencil, X, Loader2, Plus
} from 'lucide-react';

export default function Expenses() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isGlobal = !id;

    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading]   = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [editingId, setEditingId]     = useState(null);
    const [editForm, setEditForm]       = useState({ amount: '', description: '' });
    const [savingEdit, setSavingEdit]   = useState(false);
    const [allJobs, setAllJobs]         = useState([]);

    const [newExpense, setNewExpense] = useState({ amount: '', category: 'Materials', description: '', job_id: '' });

    const categories = [
        { name: 'Materials', icon: '🌲' },
        { name: 'Rental',    icon: '🛠️' },
        { name: 'Fuel',      icon: '⛽' },
        { name: 'Labor',     icon: '👷' },
        { name: 'Dump Fee',  icon: '🗑️' },
    ];

    useEffect(() => { fetchExpenses(); }, [id]);
    useEffect(() => { if (isGlobal) fetchJobs(); }, [isGlobal]);

    const fetchExpenses = async () => {
        setLoading(true);
        try {
            const endpoint = isGlobal ? '/expenses' : `/jobs/${id}/expenses`;
            const res = await api.get(endpoint);
            const data = res.data.expenses || (Array.isArray(res.data) ? res.data : []);
            setExpenses(data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchJobs = async () => {
        try {
            const res = await api.get('/jobs');
            setAllJobs(Array.isArray(res.data) ? res.data : []);
        } catch (err) { console.error(err); }
    };

    const handleAddExpense = async (e) => {
        e.preventDefault();
        const jobId = isGlobal ? newExpense.job_id : id;
        if (isGlobal && !jobId) return alert('Please select a job.');
        try {
            const res = await api.post(`/jobs/${jobId}/expenses`, {
                job_id:      parseInt(jobId),
                category:    newExpense.category,
                amount:      parseFloat(newExpense.amount),
                description: newExpense.description || '',
                spent_at:    new Date().toISOString().split('T')[0],
            });
            setExpenses(prev => [res.data.expense || res.data, ...prev]);
            setNewExpense({ amount: '', category: 'Materials', description: '', job_id: '' });
            setShowForm(false);
        } catch (err) { alert(`Error: ${err.response?.data?.message || 'Failed to save'}`); }
    };

    const startEdit = (exp) => {
        setEditingId(exp.id);
        setEditForm({ amount: exp.amount, description: exp.description || '' });
    };

    const handleEditSave = async (expId) => {
        setSavingEdit(true);
        try {
            await api.patch(`/expenses/${expId}`, {
                amount:      parseFloat(editForm.amount),
                description: editForm.description,
            });
            setExpenses(prev => prev.map(e => e.id === expId
                ? { ...e, amount: editForm.amount, description: editForm.description }
                : e
            ));
            setEditingId(null);
        } catch (err) { alert(err.response?.data?.message || 'Failed to update expense.'); }
        finally { setSavingEdit(false); }
    };

    const handleDelete = async (expId) => {
        if (!window.confirm('Delete this expense?')) return;
        try {
            await api.delete(`/expenses/${expId}`);
            setExpenses(prev => prev.filter(e => e.id !== expId));
        } catch (err) { alert('Failed to delete expense.'); }
    };

    const filteredExpenses = expenses.filter(exp =>
        exp.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        exp.category?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const total = filteredExpenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);

    if (loading) return <div className="p-10 text-center font-black text-gray-400 uppercase tracking-widest text-xs">Loading Ledger...</div>;

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4 pt-20 lg:pt-4">

            {!isGlobal && (
                <button onClick={() => navigate(`/jobs/${id}`)}
                    className="flex items-center gap-2 text-gray-400 hover:text-gray-900 transition-colors font-black text-[10px] uppercase tracking-widest mb-2">
                    <ArrowLeft size={14}/> Back to Project Details
                </button>
            )}

            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 py-4">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight">
                        {isGlobal ? 'Company Expenses' : 'Job Expenses'}
                    </h1>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                        {isGlobal ? 'Master Transaction Ledger' : `Project ID: #${id}`}
                    </p>
                </div>
                <div className="flex gap-3 w-full md:w-auto">
                    {isGlobal && (
                        <div className="relative flex-1 md:w-64">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16}/>
                            <input type="text" placeholder="Search ledger..."
                                className="w-full bg-white border border-gray-100 rounded-2xl py-3 pl-12 pr-4 text-[10px] font-black uppercase tracking-widest outline-none focus:ring-2 ring-green-500/20"
                                value={searchQuery} onChange={e => setSearchQuery(e.target.value)}/>
                        </div>
                    )}
                    <button onClick={() => setShowForm(!showForm)}
                        className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 ${
                            showForm ? 'bg-red-50 text-red-500 border border-red-100' : 'bg-green-600 text-white shadow-lg shadow-green-100'
                        }`}>
                        {showForm ? <X size={14}/> : <><Plus size={14}/> Add Expense</>}
                    </button>
                </div>
            </div>

            {/* ADD FORM */}
            {showForm && (
                <form onSubmit={handleAddExpense} className="bg-white border border-gray-100 rounded-[2.5rem] p-8 shadow-2xl">
                    {/* Job selector — only on global page */}
                    {isGlobal && (
                        <div className="mb-6">
                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2">Select Job</p>
                            <select required value={newExpense.job_id}
                                onChange={e => setNewExpense({...newExpense, job_id: e.target.value})}
                                className="w-full bg-gray-50 px-4 py-3 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                                <option value="">— Pick a job —</option>
                                {allJobs.map(j => (
                                    <option key={j.id} value={j.id}>
                                        #{j.id} — {j.lead?.full_name || 'Unknown'} ({j.scheduled_date})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
                        {categories.map(cat => (
                            <button key={cat.name} type="button"
                                onClick={() => setNewExpense({...newExpense, category: cat.name})}
                                className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${
                                    newExpense.category === cat.name
                                        ? 'bg-green-600 border-green-600 text-white'
                                        : 'bg-gray-50 border-transparent text-gray-400'
                                }`}>
                                <span className="text-xl">{cat.icon}</span>
                                <span className="text-[8px] font-black uppercase">{cat.name}</span>
                            </button>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <input type="number" placeholder="Amount" required
                            className="bg-gray-50 p-4 rounded-xl font-black outline-none focus:ring-2 focus:ring-green-500"
                            value={newExpense.amount} onChange={e => setNewExpense({...newExpense, amount: e.target.value})}/>
                        <input type="text" placeholder="Description"
                            className="bg-gray-50 p-4 rounded-xl font-bold outline-none focus:ring-2 focus:ring-green-500"
                            value={newExpense.description} onChange={e => setNewExpense({...newExpense, description: e.target.value})}/>
                    </div>
                    <button type="submit" className="w-full bg-gray-900 text-white py-4 rounded-xl font-black uppercase text-[10px] tracking-widest">
                        Save Transaction
                    </button>
                </form>
            )}

            {/* TOTAL */}
            {filteredExpenses.length > 0 && (
                <div className="flex justify-end">
                    <div className="bg-red-50 border border-red-100 rounded-2xl px-5 py-3 text-right">
                        <p className="text-[9px] font-black text-red-400 uppercase tracking-widest">Total</p>
                        <p className="text-xl font-black text-red-600">-${total.toFixed(2)}</p>
                    </div>
                </div>
            )}

            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b border-gray-50">
                            <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Details</th>
                            {isGlobal && <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Project</th>}
                            <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
                            <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Amount</th>
                            <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {filteredExpenses.map(exp => (
                            <tr key={exp.id} className="hover:bg-gray-50/50 transition-colors">
                                <td className="p-6">
                                    {editingId === exp.id ? (
                                        <div className="flex gap-2 items-center">
                                            <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-lg shrink-0">
                                                {categories.find(c => c.name === exp.category)?.icon || '💰'}
                                            </div>
                                            <input type="text" value={editForm.description}
                                                onChange={e => setEditForm({...editForm, description: e.target.value})}
                                                className="bg-gray-50 px-3 py-2 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500 w-40"
                                                placeholder="Description"/>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-lg">
                                                {categories.find(c => c.name === exp.category)?.icon || '💰'}
                                            </div>
                                            <div>
                                                <p className="text-[11px] font-black text-gray-900 uppercase tracking-tight">{exp.category}</p>
                                                <p className="text-[10px] font-bold text-gray-400 uppercase">{exp.description || 'No Description'}</p>
                                            </div>
                                        </div>
                                    )}
                                </td>
                                {isGlobal && (
                                    <td className="p-6">
                                        <button onClick={() => navigate(`/jobs/${exp.job_id}`)}
                                            className="text-[10px] font-black text-blue-500 uppercase hover:underline">
                                            View Job #{exp.job_id}
                                        </button>
                                    </td>
                                )}
                                <td className="p-6 text-[10px] font-black text-gray-500 uppercase">{exp.spent_at}</td>
                                <td className="p-6 text-right font-black">
                                    {editingId === exp.id ? (
                                        <input type="number" value={editForm.amount}
                                            onChange={e => setEditForm({...editForm, amount: e.target.value})}
                                            className="bg-gray-50 px-3 py-2 rounded-xl text-sm font-black outline-none focus:ring-2 focus:ring-green-500 w-28 text-right"/>
                                    ) : (
                                        <span className="text-red-600">-${parseFloat(exp.amount).toFixed(2)}</span>
                                    )}
                                </td>
                                <td className="p-6">
                                    <div className="flex items-center justify-end gap-2">
                                        {editingId === exp.id ? (
                                            <>
                                                <button onClick={() => handleEditSave(exp.id)} disabled={savingEdit}
                                                    className="p-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all">
                                                    {savingEdit ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>}
                                                </button>
                                                <button onClick={() => setEditingId(null)}
                                                    className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-all">
                                                    <X size={14}/>
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button onClick={() => startEdit(exp)}
                                                    className="p-2 text-gray-300 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all">
                                                    <Pencil size={14}/>
                                                </button>
                                                <button onClick={() => handleDelete(exp.id)}
                                                    className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                                                    <Trash2 size={14}/>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {filteredExpenses.length === 0 && (
                    <div className="p-20 text-center text-[10px] font-black text-gray-300 uppercase tracking-widest italic">No transactions found.</div>
                )}
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
                {filteredExpenses.map(exp => (
                    <div key={exp.id} className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-lg">
                                    {categories.find(c => c.name === exp.category)?.icon || '💰'}
                                </div>
                                <div>
                                    <p className="text-xs font-black text-gray-900 uppercase">{exp.category}</p>
                                    <p className="text-[10px] text-gray-400 font-bold">{exp.description || 'No Description'}</p>
                                </div>
                            </div>
                            <span className="font-black text-red-600">-${parseFloat(exp.amount).toFixed(2)}</span>
                        </div>

                        {editingId === exp.id ? (
                            <div className="space-y-2">
                                <input type="number" value={editForm.amount} onChange={e => setEditForm({...editForm, amount: e.target.value})}
                                    className="w-full bg-gray-50 px-3 py-2.5 rounded-xl text-sm font-black outline-none focus:ring-2 focus:ring-green-500" placeholder="Amount"/>
                                <input type="text" value={editForm.description} onChange={e => setEditForm({...editForm, description: e.target.value})}
                                    className="w-full bg-gray-50 px-3 py-2.5 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500" placeholder="Description"/>
                                <div className="flex gap-2">
                                    <button onClick={() => handleEditSave(exp.id)} disabled={savingEdit}
                                        className="flex-1 py-2.5 bg-green-600 text-white rounded-xl font-black text-xs uppercase flex items-center justify-center gap-1">
                                        {savingEdit ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>} Save
                                    </button>
                                    <button onClick={() => setEditingId(null)}
                                        className="flex-1 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-black text-xs uppercase">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between pt-1 border-t border-gray-50">
                                <span className="text-[10px] text-gray-400 font-bold uppercase">{exp.spent_at}</span>
                                <div className="flex items-center gap-2">
                                    {isGlobal && (
                                        <button onClick={() => navigate(`/jobs/${exp.job_id}`)} className="text-[10px] font-black text-blue-500 uppercase hover:underline">View Job #{exp.job_id}</button>
                                    )}
                                    <button onClick={() => startEdit(exp)} className="p-2 text-gray-300 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"><Pencil size={14}/></button>
                                    <button onClick={() => handleDelete(exp.id)} className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"><Trash2 size={14}/></button>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
                {filteredExpenses.length === 0 && (
                    <div className="p-12 text-center text-gray-300 font-black uppercase text-[10px] tracking-widest">No transactions found.</div>
                )}
            </div>

            {!isGlobal && (
                <div className="flex justify-center pt-4">
                    <button onClick={() => navigate(`/jobs/${id}`)}
                        className="flex items-center gap-2 bg-gray-900 text-white px-10 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl hover:bg-gray-800 transition-all">
                        <Check size={16}/> Finish and Return to Job
                    </button>
                </div>
            )}
        </div>
    );
}
