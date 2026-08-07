import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { 
    CheckCircle, Calendar, User, DollarSign, 
    ArrowLeft, Tag, Mail, Download, FileText, Loader2,
    Pencil, X, Check, Plus, Trash2
} from 'lucide-react';

export default function OfferDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [offer, setOffer]           = useState(null);
    const [loading, setLoading]       = useState(true);
    const [isSending, setIsSending]   = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);

    // ── edit items state ──────────────────────────────────────
    const [editingItems, setEditingItems] = useState(false);
    const [editedItems,  setEditedItems]  = useState([]);
    const [editedDiscount, setEditedDiscount] = useState(0);
    const [savingItems,  setSavingItems]  = useState(false);
    // ─────────────────────────────────────────────────────────

    useEffect(() => { fetchOffer(); }, [id]);

    const fetchOffer = async () => {
        try {
            const res = await api.get(`/offers/${id}`);
            setOffer(res.data);
            setEditedItems(res.data.items?.map(item => ({ ...item })) || []);
            setEditedDiscount(res.data.discount || 0);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    // ── item helpers ─────────────────────────────────────────
    const updateEditedItem = (index, field, value) => {
        const updated = [...editedItems];
        let val = (field === 'quantity' || field === 'unit_price') ? parseFloat(value) || 0 : value;
        updated[index][field] = val;
        if (field === 'quantity' || field === 'unit_price') {
            updated[index].total_price = updated[index].quantity * updated[index].unit_price;
        }
        setEditedItems(updated);
    };

    const addItem = () => setEditedItems([...editedItems, { name: '', category: 'service', quantity: 1, unit_price: 0, total_price: 0 }]);
    const removeItem = (index) => setEditedItems(editedItems.filter((_, i) => i !== index));

    const editedSubtotal = editedItems.reduce((sum, item) => sum + parseFloat(item.total_price || 0), 0);
    const editedTotal    = editedSubtotal - parseFloat(editedDiscount || 0);

    const handleSaveItems = async () => {
        setSavingItems(true);
        try {
            // Update each item individually via patch, then update offer totals
            await api.patch(`/offers/${id}`, {
                items:    editedItems,
                subtotal: editedSubtotal,
                discount: editedDiscount,
                total:    editedTotal,
            });
            await fetchOffer();
            setEditingItems(false);
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to save changes.');
        } finally {
            setSavingItems(false);
        }
    };

    const cancelEditItems = () => {
        setEditedItems(offer.items?.map(item => ({ ...item })) || []);
        setEditedDiscount(offer.discount || 0);
        setEditingItems(false);
    };
    // ─────────────────────────────────────────────────────────

    const handleDownloadPDF = async () => {
        setIsDownloading(true);
        try {
            const response = await api.get(`/offers/${id}/download-pdf`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Quote_${offer.id}_${offer.lead.full_name}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch { alert('Failed to generate PDF.'); }
        finally { setIsDownloading(false); }
    };

    const handleSendEmail = async () => {
        setIsSending(true);
        try {
            await api.post(`/offers/${id}/send-email`);
            alert('Professional Quote emailed successfully!');
        } catch { alert('Failed to send email. Check SMTP settings.'); }
        finally { setIsSending(false); }
    };

    const handleConvertToJob = async () => {
        try {
            await api.post(`/offers/${offer.id}/convert`);
            alert('Success! Offer converted to Job.');
            navigate('/jobs');
        } catch (err) { alert('Error: ' + (err.response?.data?.message || 'Check console')); }
    };

    if (loading) return (
        <div className="p-20 text-center font-bold text-gray-400 flex justify-center items-center gap-2">
            <Loader2 className="animate-spin"/> Loading Quote...
        </div>
    );

    const statusColors = {
        accepted: 'bg-green-100 text-green-700',
        pending:  'bg-yellow-100 text-yellow-700',
        sent:     'bg-blue-100 text-blue-700',
        rejected: 'bg-red-100 text-red-700',
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4 mt-8">

            {/* HEADER ACTIONS */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <button onClick={() => navigate('/offers')} className="flex items-center gap-2 text-sm font-bold text-gray-400 hover:text-indigo-600 transition-colors">
                    <ArrowLeft size={16}/> Back to Quotation Center
                </button>
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    <button onClick={handleDownloadPDF} disabled={isDownloading}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 p-3 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all shadow-sm text-xs font-bold">
                        {isDownloading ? <Loader2 size={18} className="animate-spin"/> : <Download size={18} className="text-gray-600"/>}
                        {isDownloading ? 'Generating...' : 'Download PDF'}
                    </button>
                    <button onClick={handleSendEmail} disabled={isSending}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 p-3 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-all shadow-sm text-xs font-bold text-indigo-600">
                        {isSending ? <Loader2 size={18} className="animate-spin"/> : <Mail size={18}/>}
                        {isSending ? 'Sending...' : 'Email to Client'}
                    </button>
                    {/* Convert button — show even if accepted so user can re-convert */}
                    <button onClick={handleConvertToJob}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-green-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-green-100 hover:scale-[1.02] active:scale-95 transition-all text-xs">
                        <CheckCircle size={18}/> Approve & Create Job
                    </button>
                </div>
            </div>

            {/* INFO CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 text-gray-400 font-black uppercase text-[10px]"><User size={16}/> Customer</div>
                    <div>
                        <p className="text-xl font-black text-gray-900">{offer?.lead?.full_name}</p>
                        <p className="text-sm font-medium text-gray-500">{offer?.lead?.phone}</p>
                        <p className="text-xs text-gray-400">{offer?.lead?.email}</p>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 text-gray-400 font-black uppercase text-[10px]"><DollarSign size={16}/> Financial Summary</div>
                    <div className="space-y-1">
                        <div className="flex justify-between text-sm font-medium">
                            <span className="text-gray-400">Subtotal</span>
                            <span className="text-gray-900 font-bold">${offer?.subtotal}</span>
                        </div>
                        <div className="flex justify-between text-sm font-medium text-red-500">
                            <span>Discount</span>
                            <span>-${offer?.discount}</span>
                        </div>
                        <div className="pt-2 border-t flex justify-between items-end">
                            <span className="text-xs font-black text-gray-400 uppercase">Grand Total</span>
                            <span className="text-2xl font-black text-green-600">${offer?.total}</span>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 text-gray-400 font-black uppercase text-[10px]"><Tag size={16}/> Status & Date</div>
                    <div>
                        <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase inline-block ${statusColors[offer.status] || 'bg-gray-100 text-gray-500'}`}>
                            {offer.status}
                        </span>
                        <p className="text-[10px] text-gray-400 mt-2 font-bold uppercase tracking-widest">
                            ID: QT-{offer.id} | {new Date(offer.created_at).toLocaleDateString()}
                        </p>
                    </div>
                </div>
            </div>

            {/* ── LINE ITEMS — EDITABLE ── */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FileText size={18} className="text-gray-400"/>
                        <h3 className="text-xs font-black uppercase text-gray-900">Project Scope & Items</h3>
                    </div>
                    {!editingItems ? (
                        <button onClick={() => setEditingItems(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl font-black text-[10px] uppercase hover:bg-blue-100 transition-all">
                            <Pencil size={13}/> Edit Items & Prices
                        </button>
                    ) : (
                        <div className="flex gap-2">
                            <button onClick={handleSaveItems} disabled={savingItems}
                                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl font-black text-[10px] uppercase hover:bg-green-700 transition-all disabled:opacity-60">
                                {savingItems ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>} Save
                            </button>
                            <button onClick={cancelEditItems}
                                className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-600 rounded-xl font-black text-[10px] uppercase">
                                <X size={12}/> Cancel
                            </button>
                        </div>
                    )}
                </div>

                {/* VIEW MODE */}
                {!editingItems && (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50">
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400">Description</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-center">Category</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-center">Qty</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-right">Unit Price</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {offer.items?.map((item, idx) => (
                                <tr key={idx} className="text-sm">
                                    <td className="px-6 py-4 font-bold text-gray-800">{item.name}</td>
                                    <td className="px-6 py-4 text-center">
                                        <span className="text-[9px] font-black uppercase px-2 py-1 bg-gray-100 rounded-md text-gray-500">{item.category}</span>
                                    </td>
                                    <td className="px-6 py-4 text-center font-medium">{item.quantity}</td>
                                    <td className="px-6 py-4 text-right font-medium text-gray-600">${parseFloat(item.unit_price).toFixed(2)}</td>
                                    <td className="px-6 py-4 text-right font-black text-gray-900">${parseFloat(item.total_price).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t-2 border-gray-100">
                            <tr>
                                <td colSpan={4} className="px-6 py-3 text-right text-xs font-black text-gray-400 uppercase">Subtotal</td>
                                <td className="px-6 py-3 text-right font-black text-gray-700">${offer.subtotal}</td>
                            </tr>
                            <tr>
                                <td colSpan={4} className="px-6 py-2 text-right text-xs font-black text-red-400 uppercase">Discount</td>
                                <td className="px-6 py-2 text-right font-black text-red-500">-${offer.discount}</td>
                            </tr>
                            <tr className="bg-gray-50">
                                <td colSpan={4} className="px-6 py-4 text-right text-sm font-black text-gray-900 uppercase">Grand Total</td>
                                <td className="px-6 py-4 text-right text-xl font-black text-green-600">${offer.total}</td>
                            </tr>
                        </tfoot>
                    </table>
                )}

                {/* EDIT MODE */}
                {editingItems && (
                    <div className="p-6 space-y-4">
                        {editedItems.map((item, index) => (
                            <div key={index} className="flex flex-wrap md:flex-nowrap gap-3 items-center bg-gray-50 p-3 rounded-2xl">
                                {/* Name */}
                                <input value={item.name} onChange={e => updateEditedItem(index, 'name', e.target.value)}
                                    className="flex-[3] bg-white border border-gray-100 px-3 py-2 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"
                                    placeholder="Description"/>
                                {/* Category */}
                                <select value={item.category} onChange={e => updateEditedItem(index, 'category', e.target.value)}
                                    className="w-28 bg-white border border-gray-100 px-2 py-2 rounded-xl text-[10px] font-black uppercase outline-none">
                                    <option value="service">Service</option>
                                    <option value="material">Material</option>
                                    <option value="equipment">Rental</option>
                                </select>
                                {/* Qty */}
                                <div className="flex flex-col items-center">
                                    <span className="text-[9px] text-gray-400 font-black uppercase mb-1">Qty</span>
                                    <input type="number" value={item.quantity} onChange={e => updateEditedItem(index, 'quantity', e.target.value)}
                                        className="w-16 bg-white border border-gray-100 px-2 py-2 rounded-xl text-sm text-center font-bold outline-none focus:ring-2 focus:ring-green-500"/>
                                </div>
                                {/* Unit Price */}
                                <div className="flex flex-col items-center">
                                    <span className="text-[9px] text-gray-400 font-black uppercase mb-1">Unit $</span>
                                    <input type="number" value={item.unit_price} onChange={e => updateEditedItem(index, 'unit_price', e.target.value)}
                                        className="w-28 bg-white border border-gray-100 px-2 py-2 rounded-xl text-sm text-right font-bold outline-none focus:ring-2 focus:ring-green-500"/>
                                </div>
                                {/* Total */}
                                <div className="flex flex-col items-end min-w-[70px]">
                                    <span className="text-[9px] text-gray-400 font-black uppercase mb-1">Total</span>
                                    <span className="font-black text-gray-900">${parseFloat(item.total_price || 0).toFixed(2)}</span>
                                </div>
                                {/* Remove */}
                                <button onClick={() => removeItem(index)} className="text-gray-300 hover:text-red-500 transition-all mt-4">
                                    <Trash2 size={16}/>
                                </button>
                            </div>
                        ))}

                        {/* Add item */}
                        <button onClick={addItem}
                            className="flex items-center gap-2 text-[10px] font-black text-green-600 uppercase hover:text-green-700 transition-all">
                            <Plus size={14}/> Add Item
                        </button>

                        {/* Discount + Totals */}
                        <div className="flex flex-col items-end border-t pt-4 space-y-2">
                            <div className="flex items-center gap-4 text-sm font-bold text-gray-400">
                                <span>SUBTOTAL</span>
                                <span className="text-gray-900">${editedSubtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex items-center gap-4 text-sm font-bold text-red-400">
                                <span>DISCOUNT</span>
                                <input type="number" value={editedDiscount}
                                    onChange={e => setEditedDiscount(parseFloat(e.target.value) || 0)}
                                    className="w-24 text-right bg-gray-50 border border-gray-100 px-2 py-1.5 rounded-xl font-black outline-none focus:ring-2 focus:ring-green-500"/>
                            </div>
                            <div className="flex items-center gap-4 pt-2 border-t">
                                <span className="font-black text-gray-900 uppercase text-sm">TOTAL</span>
                                <span className="text-2xl font-black text-green-600">${editedTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* NOTES */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
                    <h3 className="text-[10px] font-black uppercase text-gray-400 mb-4">Message to Customer</h3>
                    <p className="text-gray-700 leading-relaxed font-medium italic">
                        "{offer.message_to_customer || 'No public message provided.'}"
                    </p>
                </div>
                <div className="bg-gray-50 p-8 rounded-3xl border border-dashed border-gray-200">
                    <h3 className="text-[10px] font-black uppercase text-gray-400 mb-4">Internal Staff Notes</h3>
                    <p className="text-gray-500 text-sm font-medium">
                        {offer.internal_notes || 'No internal notes for this quote.'}
                    </p>
                </div>
            </div>
        </div>
    );
}
