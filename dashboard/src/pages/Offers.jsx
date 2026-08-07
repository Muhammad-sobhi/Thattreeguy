import React, { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import { Link } from 'react-router-dom';
import {
    Search, Plus, X, ChevronRight, Trash2, Printer, Pencil, Loader2, DollarSign, TreePine, AlertTriangle, CheckCircle2,
    ArrowUpDown, ArrowUp, ArrowDown
} from 'lucide-react';

const serviceList = [
    "Tree Removal", "Tree Trimming", "Stump Grinding", "Tree Planting",
    "Emergency Service", "Lot Clearing", "Crown Reduction", "Cable & Bracing",
    "Tree Health Assessment", "Other"
];

const statusOptions = ['draft', 'pending', 'sent', 'accepted', 'rejected'];

const statusColors = {
    draft:    'bg-purple-100 text-purple-700',
    accepted: 'bg-green-100 text-green-700',
    pending:  'bg-yellow-100 text-yellow-700',
    sent:     'bg-blue-100 text-blue-700',
    rejected: 'bg-red-100 text-red-700',
};

const filterOptions = [
    { id: 'all',      label: 'All' },
    { id: 'draft',    label: 'Drafts' },
    { id: 'pending',  label: 'Pending' },
    { id: 'accepted', label: 'Accepted' },
];

// ── City DBH thresholds (cm) ──
const CITY_DBH_THRESHOLDS = {
    Mississauga: 15,
    Toronto:     30,
    Vaughan:     20,
    Brampton:    20,
    Oakville:    20,
    Burlington:  20,
    Markham:     20,
    Richmond_Hill: 20,
    Pickering:   20,
    Ajax:        20,
    Whitby:      20,
    Oshawa:      20,
    Other:       null,
};

const CITY_LABELS = {
    Richmond_Hill: 'Richmond Hill',
};

// ── Scope of Work generator ──
function generateScopeOfWork({ city, dbh, height, siteCleaning, stumpGrinding, paymentMethod, logDisposal, accessGate }) {
    if (!city || !dbh || !height) return '';

    const threshold = CITY_DBH_THRESHOLDS[city];
    const cityLabel = CITY_LABELS[city] || city;
    const dbhNum = parseFloat(dbh);
    const heightNum = parseFloat(height);

    let permitText;
    if (threshold === null) {
        permitText = `permit requirements vary and should be verified with local authorities`;
    } else if (dbhNum >= threshold) {
        permitText = `a permit is required, as the DBH of ${dbhNum} cm meets or exceeds the ${cityLabel} threshold of ${threshold} cm`;
    } else {
        permitText = `a permit is not required, as the DBH of ${dbhNum} cm is below the ${cityLabel} threshold of ${threshold} cm`;
    }

    const equipmentText = heightNum > 20
        ? `Due to the tree height of ${heightNum} feet, this job will require the use of a climber, bucket truck, or crane`
        : `Due to the tree height of ${heightNum} feet, this job does not require heavy equipment or aerial access`;

    const cleaningText = siteCleaning === 'yes'
        ? `Site cleaning is included upon completion of all work`
        : `Site cleaning is not included in this scope`;

    const grindingText = stumpGrinding === 'yes'
        ? `Stump grinding is included as part of this service`
        : `Stump grinding is not included in this scope`;

    const logDisposalText = logDisposal === 'yes'
        ? `Log disposal is included — all logs and debris will be removed from the property`
        : logDisposal === 'no'
        ? `Log disposal is not included — logs will be left on-site`
        : '';

    const accessGateText = accessGate === 'front'
        ? `Access to the worksite will be through the front yard`
        : accessGate === 'back'
        ? `Access to the worksite will be through the back yard`
        : '';

    let paymentText;
    if (paymentMethod === 'Cash-E-Transfer-Cheque') {
        paymentText = `Payment for this project will be accepted via Cash, E-Transfer, or Cheque`;
    } else if (paymentMethod) {
        paymentText = `Payment for this project will be made via ${paymentMethod}`;
    } else {
        paymentText = `Payment method to be confirmed`;
    }

    const parts = [
        `This scope of work covers the removal of a tree located in ${cityLabel}.`,
        `The tree has a diameter at breast height (DBH) of ${dbhNum} cm and a height of ${heightNum} feet.`,
        `Based on ${cityLabel} municipal regulations, ${permitText}.`,
        `${equipmentText}.`,
        accessGateText ? `${accessGateText}.` : null,
        `${cleaningText}.`,
        `${grindingText}.`,
        logDisposalText ? `${logDisposalText}.` : null,
        `${paymentText}.`,
    ].filter(Boolean);

    return parts.join(' ');
}

// ── Reusable Scope of Work Builder Panel ──
function ScopeBuilder({ value, onChange }) {
    const [city, setCity]                   = useState('');
    const [dbh, setDbh]                     = useState('');
    const [height, setHeight]               = useState('');
    const [siteCleaning, setSiteCleaning]   = useState('');
    const [stumpGrinding, setStumpGrinding] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('');
    const [logDisposal, setLogDisposal]     = useState('');
    const [accessGate, setAccessGate]       = useState('');
    const [open, setOpen]                   = useState(false);

    const threshold = city ? CITY_DBH_THRESHOLDS[city] : null;
    const dbhNum    = parseFloat(dbh) || 0;
    const heightNum = parseFloat(height) || 0;

    const permitStatus = threshold !== null && dbh
        ? dbhNum >= threshold ? 'required' : 'not_required'
        : threshold === null && city ? 'check' : null;

    const equipStatus = height
        ? heightNum > 20 ? 'heavy' : 'light'
        : null;

    useEffect(() => {
        if (!city || !dbh || !height || !paymentMethod) return;
        const scope = generateScopeOfWork({ city, dbh, height, siteCleaning, stumpGrinding, paymentMethod, logDisposal, accessGate });
        onChange(scope);
    }, [city, dbh, height, siteCleaning, stumpGrinding, paymentMethod, logDisposal, accessGate]);

    const handleApply = () => {
        if (!city || !dbh || !height || !paymentMethod) return;
        const scope = generateScopeOfWork({ city, dbh, height, siteCleaning, stumpGrinding, paymentMethod, logDisposal, accessGate });
        onChange(scope);
        setOpen(false);
    };

    return (
        <div className="space-y-3">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2 ${
                    open
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 bg-gray-50 text-gray-500 hover:border-green-300 hover:text-green-600'
                }`}
            >
                <TreePine size={13}/>
                {open ? 'Close Scope Builder' : '⚡ Auto-Generate Scope of Work'}
            </button>

            {open && (
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-100 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-2 mb-1">
                        <TreePine size={14} className="text-green-600"/>
                        <span className="text-[10px] font-black uppercase text-green-700 tracking-widest">Scope of Work Builder</span>
                    </div>

                    {/* Row 1: City + DBH */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">City</label>
                            <select
                                value={city}
                                onChange={e => setCity(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            >
                                <option value="">Select City...</option>
                                {Object.keys(CITY_DBH_THRESHOLDS).map(c => (
                                    <option key={c} value={c}>{CITY_LABELS[c] || c}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">DBH (cm)</label>
                            <input
                                type="number" min="0" placeholder="e.g. 25"
                                value={dbh} onChange={e => setDbh(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            />
                        </div>
                    </div>

                    {/* Permit Status Banner */}
                    {permitStatus && (
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest ${
                            permitStatus === 'required'
                                ? 'bg-red-50 text-red-600 border border-red-100'
                                : permitStatus === 'not_required'
                                    ? 'bg-green-50 text-green-700 border border-green-100'
                                    : 'bg-yellow-50 text-yellow-700 border border-yellow-100'
                        }`}>
                            {permitStatus === 'required' && <><AlertTriangle size={11}/> ⚠ Permit Required — DBH {dbhNum}cm ≥ {threshold}cm threshold</>}
                            {permitStatus === 'not_required' && <><CheckCircle2 size={11}/> ✓ Permit Not Required — DBH {dbhNum}cm &lt; {threshold}cm threshold</>}
                            {permitStatus === 'check' && <>⚠ Verify permit requirements with local municipality</>}
                        </div>
                    )}

                    {/* Row 2: Height + Payment */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">Tree Height (ft)</label>
                            <input
                                type="number" min="0" placeholder="e.g. 35"
                                value={height} onChange={e => setHeight(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">Payment Method</label>
                            <select
                                value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            >
                                <option value="">Select...</option>
                                <option value="Cash">Cash</option>
                                <option value="E-Transfer">E-Transfer</option>
                                <option value="Cheque">Cheque</option>
                                <option value="Credit Card">Credit Card</option>
                                <option value="Cash-E-Transfer-Cheque">Cash / E-Transfer / Cheque</option>
                            </select>
                        </div>
                    </div>

                    {/* Equipment Status Banner */}
                    {equipStatus && (
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest ${
                            equipStatus === 'heavy'
                                ? 'bg-orange-50 text-orange-600 border border-orange-100'
                                : 'bg-blue-50 text-blue-600 border border-blue-100'
                        }`}>
                            {equipStatus === 'heavy'
                                ? <><AlertTriangle size={11}/> Climber / Bucket Truck / Crane Required ({heightNum}ft &gt; 20ft)</>
                                : <><CheckCircle2 size={11}/> No Heavy Equipment Required ({heightNum}ft ≤ 20ft)</>
                            }
                        </div>
                    )}

                    {/* Row 3: Site Cleaning + Stump Grinding */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">Site Cleaning</label>
                            <select
                                value={siteCleaning} onChange={e => setSiteCleaning(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            >
                                <option value="">Select...</option>
                                <option value="yes">Yes — Included</option>
                                <option value="no">No — Excluded</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">Stump Grinding</label>
                            <select
                                value={stumpGrinding} onChange={e => setStumpGrinding(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            >
                                <option value="">Select...</option>
                                <option value="yes">Yes — Included</option>
                                <option value="no">No — Excluded</option>
                            </select>
                        </div>
                    </div>

                    {/* Row 4: Log Disposal + Access Gate  ← NEW */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">Log Disposal</label>
                            <select
                                value={logDisposal} onChange={e => setLogDisposal(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            >
                                <option value="">Select...</option>
                                <option value="yes">Yes — Included</option>
                                <option value="no">No — Left On-Site</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-gray-400">Access Gate</label>
                            <select
                                value={accessGate} onChange={e => setAccessGate(e.target.value)}
                                className="w-full px-3 py-2.5 bg-white border border-gray-100 rounded-xl font-bold text-xs outline-none focus:ring-2 focus:ring-green-400"
                            >
                                <option value="">Select...</option>
                                <option value="front">Front Yard</option>
                                <option value="back">Back Yard</option>
                            </select>
                        </div>
                    </div>

                    <button
                        type="button" onClick={handleApply}
                        disabled={!city || !dbh || !height || !paymentMethod}
                        className="w-full py-3 bg-green-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-green-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        <CheckCircle2 size={13}/> Apply to Message to Customer
                    </button>

                    {city && dbh && height && paymentMethod && (
                        <div className="bg-white border border-green-100 rounded-xl p-4 space-y-1">
                            <p className="text-[9px] font-black uppercase text-green-600 tracking-widest mb-2">Live Preview</p>
                            <p className="text-xs text-gray-700 leading-relaxed font-medium">
                                {generateScopeOfWork({ city, dbh, height, siteCleaning, stumpGrinding, paymentMethod, logDisposal, accessGate })}
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function Offers() {
    const [offers, setOffers] = useState([]);
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingOffer, setEditingOffer] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [saving, setSaving] = useState(false);
    const [activeFilter, setActiveFilter] = useState('all');
    const [sortField, setSortField] = useState('created_at');
    const [sortDir, setSortDir] = useState('desc');

    // ── create form ──
    const [leadId, setLeadId] = useState('');
    const [items, setItems] = useState([{ name: '', category: 'service', quantity: 1, unit_price: 0, total_price: 0 }]);
    const [discount, setDiscount] = useState(0);
    const [internalNotes, setInternalNotes] = useState('');
    const [messageToCustomer, setMessageToCustomer] = useState('');

    // ── full edit form ──
    const [editForm, setEditForm] = useState({
        status: '', message_to_customer: '', internal_notes: '',
        discount: 0, lead_id: ''
    });
    const [editItems, setEditItems] = useState([]);

    useEffect(() => { fetchData(); }, []);

    useEffect(() => {
        if (leads.length === 0) return;
        const prefill = sessionStorage.getItem('estimate_prefill');
        if (prefill) {
            const data = JSON.parse(prefill);
            setLeadId(data.lead_id?.toString() || '');
            const price = parseFloat(data.price) || 0;
            setItems([{
                name:        data.service || data.description || '',
                category:    'service',
                quantity:    1,
                unit_price:  price,
                total_price: price,
            }]);
            setMessageToCustomer(data.description || '');
            setShowForm(true);
            sessionStorage.removeItem('estimate_prefill');
        }
    }, [leads]);

    const fetchData = async () => {
        try {
            const [offersRes, leadsRes] = await Promise.all([api.get('/offers'), api.get('/leads')]);
            setOffers(offersRes.data);
            setLeads(leadsRes.data);
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const updateItem = (index, field, value) => {
        const newItems = [...items];
        let val = (field === 'quantity' || field === 'unit_price') ? parseFloat(value) || 0 : value;
        newItems[index][field] = val;
        if (field === 'quantity' || field === 'unit_price')
            newItems[index].total_price = newItems[index].quantity * newItems[index].unit_price;
        setItems(newItems);
    };

    const updateEditItem = (index, field, value) => {
        const updated = [...editItems];
        let val = (field === 'quantity' || field === 'unit_price') ? parseFloat(value) || 0 : value;
        updated[index][field] = val;
        if (field === 'quantity' || field === 'unit_price')
            updated[index].total_price = updated[index].quantity * updated[index].unit_price;
        setEditItems(updated);
    };

    const subtotal = items.reduce((sum, item) => sum + parseFloat(item.total_price || 0), 0);
    const total = subtotal - discount;

    const editSubtotal = editItems.reduce((sum, item) => sum + parseFloat(item.total_price || 0), 0);
    const editTotal = editSubtotal - parseFloat(editForm.discount || 0);

    const handleCreateOffer = async (e) => {
        e.preventDefault(); setSaving(true);
        try {
            await api.post('/offers', {
                lead_id: leadId, subtotal, discount, total,
                internal_notes: internalNotes,
                message_to_customer: messageToCustomer,
                items, status: 'pending'
            });
            await fetchData(); setShowForm(false); resetForm();
        } catch (err) { alert("Error: " + (err.response?.data?.message || "Check server logs")); }
        finally { setSaving(false); }
    };

    const resetForm = () => {
        setLeadId(''); setDiscount(0); setInternalNotes(''); setMessageToCustomer('');
        setItems([{ name: '', category: 'service', quantity: 1, unit_price: 0, total_price: 0 }]);
    };

    const openEdit = (offer) => {
        setEditingOffer(offer);
        setEditForm({
            status:              offer.status || 'pending',
            message_to_customer: offer.message_to_customer || '',
            internal_notes:      offer.internal_notes || '',
            discount:            offer.discount || 0,
            lead_id:             offer.lead_id || '',
        });
        setEditItems(offer.items?.map(i => ({ ...i })) || []);
        setShowForm(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleEditSave = async (e) => {
        e.preventDefault(); setSaving(true);
        try {
            await api.patch(`/offers/${editingOffer.id}`, {
                status:              editForm.status,
                message_to_customer: editForm.message_to_customer,
                internal_notes:      editForm.internal_notes,
                subtotal:            editSubtotal,
                discount:            parseFloat(editForm.discount || 0),
                total:               editTotal,
                items:               editItems,
                lead_id:             editForm.lead_id,
            });
            await fetchData(); setEditingOffer(null);
        } catch (err) { alert(err.response?.data?.message || "Error updating offer."); }
        finally { setSaving(false); }
    };

    const handleDelete = async (id) => {
        try {
            await api.delete(`/offers/${id}`);
            setOffers(offers.filter(o => o.id !== id)); setDeletingId(null);
        } catch (err) { alert(err.response?.data?.message || "Cannot delete this offer."); }
    };

    const handleSort = (field) => {
        if (sortField === field) {
            setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDir('desc');
        }
    };

    const applySorting = (arr) => {
        return [...arr].sort((a, b) => {
            if (sortField === 'created_at') {
                const aV = new Date(a.created_at || a.id || 0).getTime();
                const bV = new Date(b.created_at || b.id || 0).getTime();
                if (aV !== bV) return sortDir === 'asc' ? aV - bV : bV - aV;
                return sortDir === 'asc' ? a.id - b.id : b.id - a.id;
            }
            if (sortField === 'total') {
                const aV = parseFloat(a.total || 0);
                const bV = parseFloat(b.total || 0);
                return sortDir === 'asc' ? aV - bV : bV - aV;
            }
            if (sortField === 'status') {
                const aV = a.status || '';
                const bV = b.status || '';
                return sortDir === 'asc' ? aV.localeCompare(bV) : bV.localeCompare(aV);
            }
            if (sortField === 'customer') {
                const aV = a.lead?.full_name || '';
                const bV = b.lead?.full_name || '';
                return sortDir === 'asc' ? aV.localeCompare(bV) : bV.localeCompare(aV);
            }
            return 0;
        });
    };

    const SortIcon = ({ field }) => {
        if (sortField !== field) return <ArrowUpDown size={11} className="opacity-30"/>;
        return sortDir === 'asc' ? <ArrowUp size={11}/> : <ArrowDown size={11}/>;
    };

    const sortOptions = [
        { field: 'created_at', label: 'Date' },
        { field: 'total',      label: 'Total' },
        { field: 'status',     label: 'Status' },
        { field: 'customer',   label: 'Customer' },
    ];

    const filteredOffers = applySorting(
        offers.filter(offer => {
            const matchesSearch = offer.lead?.full_name?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesFilter = activeFilter === 'all' || offer.status === activeFilter;
            return matchesSearch && matchesFilter;
        })
    );

    if (loading) return <div className="p-10 text-center font-black uppercase text-xs text-gray-400 animate-pulse">Loading...</div>;

    return (
        <div className="space-y-6 w-full max-w-full pb-20 px-4 pt-20 lg:pt-4">

            {/* HEADER */}
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-black text-gray-900 tracking-tighter uppercase">Quotation Center</h2>
                    <p className="text-gray-500 text-xs font-bold">Total Quotes: {offers.length}</p>
                </div>
                <button onClick={() => { setShowForm(!showForm); setEditingOffer(null); }}
                    className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${showForm ? 'bg-gray-200 text-gray-700' : 'bg-green-600 text-white shadow-lg'}`}>
                    {showForm ? <X size={16}/> : <Plus size={16}/>}
                    {showForm ? 'Cancel' : 'New Quote'}
                </button>
            </div>

            {/* ── FULL EDIT PANEL ── */}
            {editingOffer && (
                <div className="bg-white border border-blue-100 rounded-[2.5rem] p-8 shadow-2xl">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h3 className="font-black text-gray-900 uppercase tracking-widest text-sm">Edit Quote</h3>
                            <p className="text-gray-400 text-xs font-bold mt-1">#QT-{editingOffer.id} — {editingOffer.lead?.full_name}</p>
                        </div>
                        <button onClick={() => setEditingOffer(null)} className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100"><X size={18}/></button>
                    </div>

                    <form onSubmit={handleEditSave} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400">Customer</label>
                                <select value={editForm.lead_id} onChange={e => setEditForm({...editForm, lead_id: e.target.value})}
                                    className="w-full px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-green-500">
                                    {leads.map(l => <option key={l.id} value={l.id}>{l.full_name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400">Status</label>
                                <div className="flex gap-2 flex-wrap">
                                    {statusOptions.map(s => (
                                        <button key={s} type="button" onClick={() => setEditForm({...editForm, status: s})}
                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${editForm.status === s ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-100 text-gray-400 hover:border-gray-300'}`}>{s}</button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <label className="text-[10px] font-black uppercase text-gray-400">Services & Materials</label>
                            {editItems.map((item, index) => (
                                <div key={index} className="flex flex-wrap md:flex-nowrap gap-3 items-center bg-gray-50 p-3 rounded-2xl">
                                    <select className="flex-[3] bg-white border border-gray-100 px-4 py-2 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"
                                        value={item.name} onChange={e => updateEditItem(index, 'name', e.target.value)} required>
                                        <option value="">Select Service...</option>
                                        {serviceList.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                    <select className="w-32 bg-white border border-gray-100 px-2 py-2 rounded-xl text-[10px] font-black uppercase outline-none"
                                        value={item.category} onChange={e => updateEditItem(index, 'category', e.target.value)}>
                                        <option value="service">Service</option>
                                        <option value="material">Material</option>
                                        <option value="equipment">Rental</option>
                                    </select>
                                    <div className="flex flex-col items-center">
                                        <span className="text-[9px] text-gray-400 font-black uppercase mb-1">Qty</span>
                                        <input type="number" className="w-16 bg-white border border-gray-100 px-2 py-2 rounded-xl text-sm text-center font-bold outline-none focus:ring-2 focus:ring-green-500"
                                            value={item.quantity} onChange={e => updateEditItem(index, 'quantity', e.target.value)}/>
                                    </div>
                                    <div className="flex flex-col items-center">
                                        <span className="text-[9px] text-gray-400 font-black uppercase mb-1">Unit $</span>
                                        <input type="number" className="w-28 bg-white border border-gray-100 px-2 py-2 rounded-xl text-sm text-right font-bold outline-none focus:ring-2 focus:ring-green-500"
                                            value={item.unit_price} onChange={e => updateEditItem(index, 'unit_price', e.target.value)}/>
                                    </div>
                                    <div className="flex flex-col items-end min-w-[70px]">
                                        <span className="text-[9px] text-gray-400 font-black uppercase mb-1">Total</span>
                                        <span className="font-black text-gray-900">${parseFloat(item.total_price || 0).toFixed(2)}</span>
                                    </div>
                                    <button type="button" onClick={() => setEditItems(editItems.filter((_, i) => i !== index))}
                                        className="text-gray-300 hover:text-red-500 transition-all mt-4"><Trash2 size={16}/></button>
                                </div>
                            ))}
                            <button type="button"
                                onClick={() => setEditItems([...editItems, { name: '', category: 'service', quantity: 1, unit_price: 0, total_price: 0 }])}
                                className="text-[10px] font-black text-green-600 uppercase hover:text-green-700">
                                + Add Item
                            </button>
                        </div>

                        <div className="space-y-3">
                            <ScopeBuilder
                                value={editForm.message_to_customer}
                                onChange={val => setEditForm({ ...editForm, message_to_customer: val })}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400">Message to Customer</label>
                                <textarea rows={4} value={editForm.message_to_customer}
                                    onChange={e => setEditForm({...editForm, message_to_customer: e.target.value})}
                                    className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm font-semibold resize-none" placeholder="Scope of work auto-generated above, or type manually..."/>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400">Internal Notes</label>
                                <textarea rows={4} value={editForm.internal_notes}
                                    onChange={e => setEditForm({...editForm, internal_notes: e.target.value})}
                                    className="w-full p-3 bg-gray-50 rounded-xl outline-none focus:ring-2 focus:ring-green-500 text-sm font-semibold resize-none" placeholder="Hidden from customer..."/>
                            </div>
                        </div>

                        <div className="flex flex-col items-end border-t pt-4 space-y-2">
                            <div className="flex items-center gap-4 text-sm font-bold text-gray-400">
                                <span>SUBTOTAL</span>
                                <span className="text-gray-900">${editSubtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex items-center gap-4 text-sm font-bold text-red-400">
                                <span>DISCOUNT</span>
                                <input type="number" value={editForm.discount}
                                    onChange={e => setEditForm({...editForm, discount: e.target.value})}
                                    className="w-24 text-right bg-gray-50 border border-gray-100 px-2 py-1.5 rounded-xl font-black outline-none focus:ring-2 focus:ring-green-500"/>
                            </div>
                            <div className="flex items-center gap-4 pt-2 border-t">
                                <span className="font-black text-gray-900 uppercase text-sm">TOTAL</span>
                                <span className="text-2xl font-black text-green-600">${editTotal.toFixed(2)}</span>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3">
                            <button type="button" onClick={() => setEditingOffer(null)}
                                className="px-6 py-2.5 rounded-xl border border-gray-200 font-black text-xs uppercase text-gray-500 hover:bg-gray-50">Cancel</button>
                            <button type="submit" disabled={saving}
                                className="px-8 py-2.5 bg-gray-900 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-green-700 transition-all disabled:opacity-60 flex items-center gap-2">
                                {saving && <Loader2 size={13} className="animate-spin"/>} Save All Changes
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ── CREATE FORM ── */}
            {showForm && (
                <div className="bg-white border border-gray-100 rounded-[2.5rem] p-8 shadow-2xl">
                    {leadId && (
                        <div className="mb-4 px-4 py-3 bg-green-50 border border-green-100 rounded-2xl text-[10px] font-black text-green-700 uppercase tracking-widest">
                            Pre-filled from estimate — review and save when ready
                        </div>
                    )}
                    <form onSubmit={handleCreateOffer} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Customer</label>
                                <select required className="w-full mt-1 px-4 py-3 bg-gray-50 rounded-xl font-bold text-sm outline-none" value={leadId} onChange={e => setLeadId(e.target.value)}>
                                    <option value="">Select Lead...</option>
                                    {leads.map(lead => <option key={lead.id} value={lead.id}>{lead.full_name}</option>)}
                                </select>
                            </div>
                            <div className="flex gap-2 items-end">
                                <button type="button" onClick={() => window.print()} className="p-3 bg-gray-100 rounded-xl"><Printer size={18}/></button>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Services & Materials</label>
                            {items.map((item, index) => (
                                <div key={index} className="flex flex-wrap md:flex-nowrap gap-3 items-center bg-gray-50 p-3 rounded-2xl">
                                    <select className="flex-[3] bg-white border border-gray-100 px-4 py-2 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-green-500"
                                        value={item.name} onChange={e => updateItem(index, 'name', e.target.value)} required>
                                        <option value="">Select Service...</option>
                                        {serviceList.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                    <select className="w-32 bg-white border border-gray-100 px-2 py-2 rounded-xl text-[10px] font-black uppercase" value={item.category} onChange={e => updateItem(index, 'category', e.target.value)}>
                                        <option value="service">Service</option>
                                        <option value="material">Material</option>
                                        <option value="equipment">Rental</option>
                                    </select>
                                    <input type="number" className="w-20 bg-white border border-gray-100 px-2 py-2 rounded-xl text-sm text-center font-bold" value={item.quantity} onChange={e => updateItem(index, 'quantity', e.target.value)}/>
                                    <input type="number" className="w-32 bg-white border border-gray-100 px-2 py-2 rounded-xl text-sm text-right font-bold" value={item.unit_price} onChange={e => updateItem(index, 'unit_price', e.target.value)}/>
                                    <div className="w-24 text-right font-black">${item.total_price.toFixed(2)}</div>
                                    <button type="button" onClick={() => setItems(items.filter((_, i) => i !== index))} className="text-gray-300 hover:text-red-500"><Trash2 size={16}/></button>
                                </div>
                            ))}
                            <button type="button" onClick={() => setItems([...items, { name: '', category: 'service', quantity: 1, unit_price: 0, total_price: 0 }])} className="text-[10px] font-black text-green-600 uppercase">+ Add Item</button>
                        </div>

                        <div className="space-y-3">
                            <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Scope of Work</label>
                            <ScopeBuilder value={messageToCustomer} onChange={val => setMessageToCustomer(val)} />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Message to Customer</label>
                                <textarea
                                    placeholder="Auto-generated from Scope Builder above, or type manually..."
                                    className="w-full p-4 bg-gray-50 rounded-2xl text-sm min-h-[120px] outline-none focus:ring-2 focus:ring-green-500 font-semibold resize-none"
                                    value={messageToCustomer} onChange={e => setMessageToCustomer(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Internal Notes</label>
                                <textarea
                                    placeholder="Hidden from customer..."
                                    className="w-full p-4 bg-gray-50 rounded-2xl text-sm min-h-[120px] outline-none focus:ring-2 focus:ring-green-500 font-semibold resize-none"
                                    value={internalNotes} onChange={e => setInternalNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col items-end border-t pt-6">
                            <div className="flex justify-between w-64 text-sm font-bold text-gray-400"><span>SUBTOTAL</span><span>${subtotal.toFixed(2)}</span></div>
                            <div className="flex justify-between w-64 text-sm font-bold text-red-400 items-center">
                                <span>DISCOUNT</span>
                                <input type="number" className="w-24 text-right bg-transparent font-black" value={discount} onChange={e => setDiscount(parseFloat(e.target.value || 0))}/>
                            </div>
                            <div className="flex justify-between w-64 pt-4 mt-2 border-t">
                                <span className="font-black">TOTAL</span>
                                <span className="text-3xl font-black text-green-600">${total.toFixed(2)}</span>
                            </div>
                        </div>

                        <button type="submit" disabled={saving} className="w-full py-4 bg-gray-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl flex items-center justify-center gap-2 disabled:opacity-60">
                            {saving && <Loader2 size={14} className="animate-spin"/>} Create & Save Quote
                        </button>
                    </form>
                </div>
            )}

            {/* LIST VIEW */}
            {!showForm && !editingOffer && (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-4 border-b border-gray-50 space-y-3">

                        {/* Search + Sort */}
                        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                            <div className="relative max-w-md w-full">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16}/>
                                <input type="text" placeholder="Search quotes..." className="w-full pl-10 pr-4 py-2 bg-gray-50 rounded-xl text-sm outline-none" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                                <span className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Sort:</span>
                                <div className="flex gap-1.5 flex-wrap">
                                    {sortOptions.map(opt => (
                                        <button key={opt.field} onClick={() => handleSort(opt.field)}
                                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all border ${
                                                sortField === opt.field
                                                    ? 'bg-gray-900 text-white border-gray-900'
                                                    : 'bg-gray-50 text-gray-400 border-gray-100 hover:border-gray-300'
                                            }`}>
                                            {opt.label} <SortIcon field={opt.field}/>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Filter Pills */}
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                            {filterOptions.map(opt => (
                                <button key={opt.id} onClick={() => setActiveFilter(opt.id)}
                                    className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all ${
                                        activeFilter === opt.id ? 'bg-gray-900 text-white shadow-md' : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
                                    }`}>
                                    {opt.label}
                                    <span className="ml-1.5 opacity-60">
                                        {opt.id === 'all' ? offers.length : offers.filter(o => o.status === opt.id).length}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* DESKTOP TABLE */}
                    <div className="hidden md:block">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400">
                                        <button onClick={() => handleSort('customer')} className="flex items-center gap-1 hover:text-gray-700">
                                            Customer <SortIcon field="customer"/>
                                        </button>
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-center">
                                        <button onClick={() => handleSort('status')} className="flex items-center gap-1 hover:text-gray-700 mx-auto">
                                            Status <SortIcon field="status"/>
                                        </button>
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-right">
                                        <button onClick={() => handleSort('total')} className="flex items-center gap-1 hover:text-gray-700 ml-auto">
                                            Total <SortIcon field="total"/>
                                        </button>
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-right">
                                        <button onClick={() => handleSort('created_at')} className="flex items-center gap-1 hover:text-gray-700 ml-auto">
                                            Date <SortIcon field="created_at"/>
                                        </button>
                                    </th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase text-gray-400 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredOffers.map(offer => (
                                    <tr key={offer.id} className="hover:bg-gray-50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <p className="font-black text-gray-900 text-sm">{offer.lead?.full_name || 'N/A'}</p>
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">#QT-{offer.id}</p>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase ${statusColors[offer.status] || 'bg-gray-100 text-gray-500'}`}>{offer.status}</span>
                                        </td>
                                        <td className="px-6 py-4 text-right font-black text-gray-900">${offer.total}</td>
                                        <td className="px-6 py-4 text-right text-[10px] text-gray-400 font-bold">
                                            {offer.created_at ? new Date(offer.created_at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : `#${offer.id}`}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-end gap-2">
                                                {deletingId === offer.id ? (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] text-red-500 font-black uppercase">Sure?</span>
                                                        <button onClick={() => handleDelete(offer.id)} className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-[10px] font-black uppercase hover:bg-red-600">Delete</button>
                                                        <button onClick={() => setDeletingId(null)} className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-[10px] font-black uppercase">Cancel</button>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <button onClick={() => openEdit(offer)} className="p-2 text-gray-300 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"><Pencil size={15}/></button>
                                                        <button onClick={() => setDeletingId(offer.id)} className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"><Trash2 size={15}/></button>
                                                        <Link to={`/offers/${offer.id}`} className="text-gray-300 hover:text-indigo-600 p-2 rounded-lg hover:bg-indigo-50 transition-all"><ChevronRight size={18}/></Link>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredOffers.length === 0 && (
                                    <tr><td colSpan={5} className="px-6 py-20 text-center text-[10px] font-black text-gray-300 uppercase tracking-widest">No quotes found</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* MOBILE CARDS */}
                    <div className="md:hidden divide-y divide-gray-50">
                        {filteredOffers.map(offer => (
                            <div key={offer.id} className="p-5 space-y-3">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="font-black text-gray-900 text-lg tracking-tight">{offer.lead?.full_name || 'N/A'}</h3>
                                        <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">#QT-{offer.id}</p>
                                        {offer.created_at && (
                                            <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                                                {new Date(offer.created_at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </p>
                                        )}
                                    </div>
                                    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase ${statusColors[offer.status] || 'bg-gray-100 text-gray-500'}`}>
                                        {offer.status}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1 font-black text-gray-900 text-xl">
                                    <DollarSign size={16} className="text-gray-400"/>{offer.total}
                                </div>
                                {deletingId === offer.id ? (
                                    <div className="flex gap-2">
                                        <button onClick={() => handleDelete(offer.id)} className="flex-1 py-3 bg-red-500 text-white rounded-xl font-black text-xs uppercase">Confirm Delete</button>
                                        <button onClick={() => setDeletingId(null)} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-xl font-black text-xs uppercase">Cancel</button>
                                    </div>
                                ) : (
                                    <div className="flex gap-2">
                                        <button onClick={() => openEdit(offer)} className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-50 text-blue-600 rounded-xl font-black text-xs uppercase active:scale-95 transition-all">
                                            <Pencil size={13}/> Edit
                                        </button>
                                        <button onClick={() => setDeletingId(offer.id)} className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-50 text-red-500 rounded-xl font-black text-xs uppercase active:scale-95 transition-all">
                                            <Trash2 size={13}/> Delete
                                        </button>
                                        <Link to={`/offers/${offer.id}`} className="flex-1 flex items-center justify-center gap-2 py-3 bg-gray-900 text-white rounded-xl font-black text-xs uppercase active:scale-95 transition-all">
                                            View <ChevronRight size={13}/>
                                        </Link>
                                    </div>
                                )}
                            </div>
                        ))}
                        {filteredOffers.length === 0 && (
                            <div className="p-16 text-center text-gray-300 font-black uppercase text-[10px] tracking-widest">No quotes found</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
