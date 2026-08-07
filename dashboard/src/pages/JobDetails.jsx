import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { 
    ArrowLeft, MapPin, Phone, Clock,
    CheckCircle, Camera, DollarSign, 
    Trash2, Download, Settings2, X, Receipt,
    TrendingUp, ShieldCheck, CreditCard,
    Pencil, Check, Loader2, Send, Star, FileText, Percent, RotateCcw
} from 'lucide-react';

import PaymentModal from '../components/PaymentModal';
import EditTaxModal from '../components/EditTaxModal';

export default function JobDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [job, setJob]         = useState(null);
    const [taxRate, setTaxRate] = useState(0);
    const [allUsers, setAllUsers] = useState([]);
    const [loading, setLoading]   = useState(true);
    const [isEditingCrew, setIsEditingCrew] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);

    const [editingDate,  setEditingDate]  = useState(false);
    const [editingPrice, setEditingPrice] = useState(false);
    const [dateForm,  setDateForm]  = useState({ scheduled_date: '', scheduled_time: '' });
    const [priceForm, setPriceForm] = useState('');
    const [savingDate,  setSavingDate]  = useState(false);
    const [savingPrice, setSavingPrice] = useState(false);
    const [sendingInvoice, setSendingInvoice] = useState(false);
    const [sendingReview,  setSendingReview]  = useState(false);

    useEffect(() => {
        fetchData();
        if (user?.role === 'super_admin') fetchTechnicians();
    }, [id]);

    const fetchData = async () => {
        try {
            const [jobRes, settingsRes] = await Promise.all([
                api.get(`/jobs/${id}`),
                api.get('/settings')
            ]);
            const j = jobRes.data;
            setJob(j);
            setTaxRate((settingsRes.data.tax_rate || 0) / 100);
            setDateForm({ scheduled_date: j.scheduled_date || '', scheduled_time: j.scheduled_time || '' });
            setPriceForm(j.price || '');
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const fetchTechnicians = async () => {
        try {
            const res = await api.get('/users');
            setAllUsers(res.data.filter(u => u.role !== 'super_admin'));
        } catch (err) { console.error(err); }
    };

    const handleSaveDate = async () => {
        setSavingDate(true);
        try {
            const res = await api.put(`/jobs/${id}`, {
                scheduled_date: dateForm.scheduled_date,
                scheduled_time: dateForm.scheduled_time || null,
            });
            setJob(prev => ({
                ...prev,
                scheduled_date: res.data.scheduled_date ?? dateForm.scheduled_date,
                scheduled_time: res.data.scheduled_time ?? dateForm.scheduled_time,
            }));
            setEditingDate(false);
        } catch { alert('Failed to update date.'); }
        finally { setSavingDate(false); }
    };

    const handleSavePrice = async () => {
        setSavingPrice(true);
        try {
            const res = await api.put(`/jobs/${id}`, { price: parseFloat(priceForm) });
            setJob(prev => ({ ...prev, price: res.data.price ?? priceForm }));
            setEditingPrice(false);
        } catch { alert('Failed to update price.'); }
        finally { setSavingPrice(false); }
    };

    const handleSendInvoice = async () => {
        if (!job.invoice?.id) return alert('No invoice found. Mark job as completed first.');
        if (!window.confirm('Send invoice email to client?')) return;
        setSendingInvoice(true);
        try {
            await api.post(`/invoices/${job.invoice.id}/send`);
            alert('Invoice sent successfully!');
        } catch { alert('Failed to send invoice.'); }
        finally { setSendingInvoice(false); }
    };

    const handleSendReview = async () => {
        if (!job.lead?.id) return alert('No lead found for this job.');
        if (!window.confirm('Send review request email to client?')) return;
        setSendingReview(true);
        try {
            await api.post(`/jobs/${id}/send-story-request`);
            alert('Review request sent successfully!');
        } catch { alert('Failed to send review request.'); }
        finally { setSendingReview(false); }
    };

    const updateStatus = async (newStatus) => {
        try {
            const res = await api.put(`/jobs/${id}`, { status: newStatus });
            const updatedJob = res.data.job || res.data;
            setJob(updatedJob);
            return updatedJob;
        } catch { alert('Failed to update status'); }
    };

    const handleUndoPayment = async () => {
        if (!window.confirm('Are you sure you want to undo payment for this job? This will reset the job status back to completed and invoice to unpaid.')) {
            return;
        }
        try {
            const invoiceId = job.invoice?.id || job.invoice_id;
            if (invoiceId) {
                await api.post(`/invoices/${invoiceId}/unpay`);
            }
            await updateStatus('completed');
            fetchData();
        } catch {
            alert('Failed to undo payment.');
        }
    };

    const handleAssignCrew = async (userId) => {
        try {
            await api.post(`/jobs/${id}/assign`, { user_id: userId });
            const res = await api.get(`/jobs/${id}`);
            setJob(res.data);
        } catch { alert('Failed to update crew assignment.'); }
    };

    const handlePhotoUpload = async (e, type) => {
        const file = e.target.files[0];
        if (!file) return;
        const formData = new FormData();
        formData.append(type, file);
        setUploading(true);
        try {
            await api.post(`/jobs/${id}/photos`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
            const res = await api.get(`/jobs/${id}`);
            setJob(res.data);
        } catch { alert('Upload failed'); }
        finally { setUploading(false); }
    };

    const handleDownloadInvoice = async () => {
        try {
            const invoiceId = job.invoice?.id || job.invoice_id;
            if (!invoiceId) return alert('No invoice found for this job.');
            const response = await api.get(`/invoices/${invoiceId}/download`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Invoice_${job.invoice?.invoice_number || job.id}.pdf`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            console.error(err);
            alert(`Could not download invoice: ${err.response?.data?.message || err.message}`);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm('Delete this project permanently?')) return;
        try {
            await api.delete(`/jobs/${id}`);
            navigate('/jobs');
        } catch { alert('Failed to delete project'); }
    };

    const handlePayment = () => {
        setIsPaymentModalOpen(true);
    };

    const handlePaymentSubmit = async (paymentAmount, paymentMethod) => {
        let invoiceId = job.invoice?.id || job.invoice_id;
        if (!invoiceId) {
            const createRes = await api.post(`/jobs/${job.id}/invoice`);
            invoiceId = createRes.data.id;
        }

        const res = await api.post(`/invoices/${invoiceId}/pay`, {
            payment_amount: paymentAmount,
            payment_method: paymentMethod
        });
        
        const updatedInvoice = res.data;
        
        if (updatedInvoice.status === 'paid') {
            const serviceBasePrice = parseFloat(job.price || 0);
            const commissionPerTech = serviceBasePrice * 0.40;
            if (job.employees?.length > 0) {
                await Promise.all(job.employees.map(emp =>
                    api.post('/earnings', {
                        user_id: emp.id, job_id: job.id,
                        type: 'Job Commission', amount: commissionPerTech,
                        earned_at: new Date().toISOString()
                    })
                ));
            }
            updateStatus('paid');
        } else {
            fetchData();
        }
    };

    const handleUpdateTaxSubmit = async (payload) => {
        let invoiceId = job.invoice?.id || job.invoice_id;
        if (!invoiceId) {
            const createRes = await api.post(`/jobs/${job.id}/invoice`);
            invoiceId = createRes.data.id;
            setJob(prev => ({ ...prev, invoice: createRes.data }));
        }

        await api.put(`/invoices/${invoiceId}`, payload);
        fetchData();
    };

    if (loading) return (
        <div className="p-20 text-center font-black text-[10px] text-gray-300 uppercase tracking-widest animate-pulse">
            Loading Project Details...
        </div>
    );

    if (!job)    return <div className="p-10 text-center font-black text-red-400">Project Not Found</div>;

    const serviceBasePrice = parseFloat(job.price || 0);
    const billableExpenses = job.expenses?.filter(exp => ['materials','rental'].includes(exp.category?.toLowerCase())) || [];
    const internalExpenses = job.expenses?.filter(exp => !['materials','rental'].includes(exp.category?.toLowerCase())) || [];
    const totalBillable    = billableExpenses.reduce((s, e) => s + parseFloat(e.amount), 0);
    const totalInternal    = internalExpenses.reduce((s, e) => s + parseFloat(e.amount), 0);
    const subtotal         = serviceBasePrice + totalBillable;
    
    // Use invoice specific tax rate & amount if custom tax set on invoice
    const currentInvoice   = job.invoice || {};
    const invoiceTaxRate   = currentInvoice.tax_rate !== undefined && currentInvoice.tax_rate !== null 
                                ? (parseFloat(currentInvoice.tax_rate) / 100) 
                                : taxRate;
    const taxAmount        = currentInvoice.tax !== undefined && currentInvoice.tax !== null
                                ? parseFloat(currentInvoice.tax)
                                : (subtotal * invoiceTaxRate);

    const grandTotalInvoice = subtotal + taxAmount;
    const netProfit        = (grandTotalInvoice - taxAmount) - (totalBillable + totalInternal);

    const isCompletedOrPaid = job.status === 'completed' || job.status === 'paid';

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4">

            {/* TOP BAR */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <button onClick={() => navigate('/jobs')} className="flex items-center gap-2 text-gray-400 hover:text-gray-900 font-black text-[10px] uppercase tracking-widest transition-colors">
                    <ArrowLeft size={16}/> Back to Schedule
                </button>
                <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                    {job.status === 'pending' && (
                        <button onClick={() => updateStatus('completed')} className="flex-1 sm:flex-none bg-indigo-600 text-white px-5 py-2.5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:bg-indigo-700 transition-all">
                            <CheckCircle size={14}/> Mark Completed
                        </button>
                    )}
                    {job.status === 'completed' && (
                        <button onClick={() => job.invoice ? handlePayment(job.invoice.id) : updateStatus('paid')} className="flex-1 sm:flex-none bg-green-600 text-white px-5 py-2.5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:bg-green-700 transition-all">
                            <CreditCard size={14}/> Mark as Paid
                        </button>
                    )}
                    {job.status === 'paid' && (
                        <div className="flex items-center gap-2">
                            <div className="bg-green-50 text-green-600 px-4 py-2.5 rounded-2xl font-black text-[10px] uppercase border border-green-100 flex items-center gap-2">
                                <ShieldCheck size={14}/> Fully Paid
                            </div>
                            <button onClick={handleUndoPayment} className="bg-amber-50 hover:bg-amber-100 text-amber-700 px-4 py-2.5 rounded-2xl font-black text-[10px] uppercase border border-amber-200/80 flex items-center gap-1.5 transition-all active:scale-95" title="Undo Payment (Reset to Completed/Unpaid)">
                                <RotateCcw size={14}/> Undo Payment
                            </button>
                        </div>
                    )}
                    {/* Send Invoice button */}
                    {isCompletedOrPaid && user?.role === 'super_admin' && (
                        <button onClick={handleSendInvoice} disabled={sendingInvoice}
                            className="flex-1 sm:flex-none bg-indigo-500 text-white px-5 py-2.5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:bg-indigo-600 transition-all disabled:opacity-60">
                            {sendingInvoice ? <Loader2 size={14} className="animate-spin"/> : <FileText size={14}/>}
                            {sendingInvoice ? 'Sending...' : 'Send Invoice'}
                        </button>
                    )}
                    {/* Send Review button */}
                    {isCompletedOrPaid && user?.role === 'super_admin' && (
                        <button onClick={handleSendReview} disabled={sendingReview}
                            className="flex-1 sm:flex-none bg-yellow-500 text-white px-5 py-2.5 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:bg-yellow-600 transition-all disabled:opacity-60">
                            {sendingReview ? <Loader2 size={14} className="animate-spin"/> : <Star size={14}/>}
                            {sendingReview ? 'Sending...' : 'Send Review'}
                        </button>
                    )}
                    {user?.role === 'super_admin' && (
                        <button onClick={handleDelete} className="p-2.5 bg-red-50 text-red-500 rounded-2xl hover:bg-red-500 hover:text-white transition-all shadow-sm">
                            <Trash2 size={18}/>
                        </button>
                    )}
                </div>
            </div>

            {/* HERO STAT CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* Client Info Card */}
                <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 space-y-6">
                    <div className="flex justify-between items-start">
                        <div>
                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                job.status === 'paid' ? 'bg-purple-100 text-purple-700' :
                                job.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                            }`}>
                                {job.status}
                            </span>
                            <h1 className="text-xl font-black text-gray-900 mt-2 uppercase tracking-tight">{job.lead?.full_name}</h1>
                        </div>
                    </div>

                    <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-3 text-gray-500 text-xs font-bold">
                            <MapPin size={16} className="text-gray-400 shrink-0"/>
                            <span className="truncate">{job.lead?.address}</span>
                        </div>
                        <div className="flex items-center gap-3 text-gray-500 text-xs font-bold">
                            <Phone size={16} className="text-gray-400 shrink-0"/>
                            <span>{job.lead?.phone}</span>
                        </div>
                        <div className="flex items-center gap-3 text-gray-500 text-xs font-bold">
                            <Clock size={16} className="text-gray-400 shrink-0"/>
                            {editingDate ? (
                                <div className="flex items-center gap-2 flex-1">
                                    <input type="date" value={dateForm.scheduled_date}
                                        onChange={e => setDateForm({ ...dateForm, scheduled_date: e.target.value })}
                                        className="bg-gray-50 border border-gray-200 rounded-xl px-2 py-1 text-xs font-bold outline-none"/>
                                    <input type="time" value={dateForm.scheduled_time}
                                        onChange={e => setDateForm({ ...dateForm, scheduled_time: e.target.value })}
                                        className="bg-gray-50 border border-gray-200 rounded-xl px-2 py-1 text-xs font-bold outline-none"/>
                                    <button onClick={handleSaveDate} disabled={savingDate} className="p-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700">
                                        {savingDate ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>}
                                    </button>
                                    <button onClick={() => setEditingDate(false)} className="p-1.5 bg-gray-100 text-gray-600 rounded-lg">
                                        <X size={12}/>
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <span>
                                        {job.scheduled_date
                                            ? `${job.scheduled_date}${job.scheduled_time ? ' @ ' + job.scheduled_time : ''}`
                                            : 'Not Scheduled'}
                                    </span>
                                    {user?.role === 'super_admin' && (
                                        <button onClick={() => setEditingDate(true)} className="p-1 text-gray-300 hover:text-gray-600 transition-colors">
                                            <Pencil size={12}/>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Financial Summary Card */}
                <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 space-y-4">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Financial Summary</p>
                    
                    <div className="space-y-2 text-xs font-bold text-gray-500">
                        <div className="flex justify-between items-center">
                            <span>Service Price:</span>
                            {editingPrice ? (
                                <div className="flex items-center gap-1">
                                    <input type="number" value={priceForm} onChange={e => setPriceForm(e.target.value)}
                                        className="w-20 bg-gray-50 border border-gray-200 rounded-xl px-2 py-1 text-xs font-black outline-none"/>
                                    <button onClick={handleSavePrice} disabled={savingPrice} className="p-1.5 bg-green-600 text-white rounded-lg">
                                        {savingPrice ? <Loader2 size={12} className="animate-spin"/> : <Check size={12}/>}
                                    </button>
                                    <button onClick={() => setEditingPrice(false)} className="p-1.5 bg-gray-100 text-gray-600 rounded-lg">
                                        <X size={12}/>
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center gap-1 font-black text-gray-900">
                                    <span>${serviceBasePrice.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
                                    {user?.role === 'super_admin' && (
                                        <button onClick={() => setEditingPrice(true)} className="p-1 text-gray-300 hover:text-gray-600 transition-colors">
                                            <Pencil size={12}/>
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex justify-between items-center">
                            <span>Billable Expenses:</span>
                            <span className="font-black text-gray-900">+${totalBillable.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span>Internal Costs:</span>
                            <span className="font-black text-red-500">-${totalInternal.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
                        </div>
                        <div className="flex justify-between items-center pt-2 border-t border-gray-100">
                            <span className="text-gray-900">Est. Tax:</span>
                            <span className="font-black text-gray-900">${taxAmount.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
                        </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex justify-between items-center">
                        <span className="text-xs font-black text-gray-900 uppercase">Estimated Net Profit</span>
                        <span className="text-xl font-black text-green-600">${netProfit.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
                    </div>
                </div>

                {/* Job Description Card */}
                <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 space-y-3">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Scope of Work</p>
                    <p className="text-xs font-bold text-gray-600 leading-relaxed bg-gray-50 p-4 rounded-2xl border border-gray-100/80 max-h-40 overflow-y-auto">
                        {job.lead?.notes || 'No specific job instructions provided.'}
                    </p>
                </div>
            </div>

            {/* MAIN CONTENT GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                <div className="lg:col-span-2 space-y-8">
                    
                    {/* Expenses Breakdowns */}
                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight">Billable Materials & Rentals</h3>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">Passed to client invoice</p>
                            </div>
                            <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-xl">${totalBillable.toFixed(2)}</span>
                        </div>
                        <div className="space-y-2">
                            {billableExpenses.map(exp => (
                                <div key={exp.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs font-bold">
                                    <span>{exp.description} <span className="text-[9px] text-gray-400 uppercase">({exp.category})</span></span>
                                    <span className="font-black text-gray-900">${parseFloat(exp.amount).toFixed(2)}</span>
                                </div>
                            ))}
                            {billableExpenses.length === 0 && (
                                <p className="text-[10px] text-gray-300 font-bold uppercase py-2">No billable materials logged</p>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100 space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight">Internal Operational Costs</h3>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">Gas, Disposal, Labor & Tools</p>
                            </div>
                            <span className="text-xs font-black text-red-500 bg-red-50 px-3 py-1 rounded-xl">${totalInternal.toFixed(2)}</span>
                        </div>
                        <div className="space-y-2">
                            {internalExpenses.map(exp => (
                                <div key={exp.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs font-bold">
                                    <span>{exp.description} <span className="text-[9px] text-gray-400 uppercase">({exp.category})</span></span>
                                    <span className="font-black text-gray-900">${parseFloat(exp.amount).toFixed(2)}</span>
                                </div>
                            ))}
                            {internalExpenses.length === 0 && (
                                <p className="text-[10px] text-gray-300 font-bold uppercase py-2">No internal costs logged</p>
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100">
                        <h3 className="text-sm font-black mb-8 uppercase tracking-widest text-gray-400">Project Photos</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <PhotoUploadBox title="Arrival State"    url={job.before_photo_url} onUpload={e => handlePhotoUpload(e,'before_photo')}/>
                            <PhotoUploadBox title="Completion State" url={job.after_photo_url}  onUpload={e => handlePhotoUpload(e,'after_photo')}/>
                        </div>
                    </div>
                </div>

                <div className="space-y-8">
                    <div className="bg-indigo-950 text-white rounded-[3rem] p-8 shadow-2xl relative overflow-hidden">
                        <div className="relative z-10 space-y-8">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-indigo-900/50 rounded-2xl"><DollarSign size={20} className="text-indigo-400"/></div>
                                <h3 className="text-xs font-black uppercase tracking-widest">Client Billing</h3>
                            </div>
                            <div>
                                <p className="text-indigo-400 text-[10px] font-black uppercase tracking-widest mb-2">Invoice Amount</p>
                                <p className="text-5xl font-black tracking-tighter">${grandTotalInvoice.toLocaleString(undefined,{minimumFractionDigits:2})}</p>
                                <p className="text-[10px] text-indigo-300/60 font-bold uppercase mt-2 italic">
                                    Incl. ${taxAmount.toFixed(2)} Tax ({(invoiceTaxRate*100).toFixed(1)}%)
                                </p>
                            </div>
                            <div className="space-y-3 pt-5 border-t border-white/10">
                                <button onClick={handleDownloadInvoice} className="w-full py-4 bg-indigo-500 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-400 transition-all">
                                    <Download size={16}/> Get Invoice PDF
                                </button>
                                <button onClick={() => setIsTaxModalOpen(true)} className="w-full py-3 bg-indigo-900/60 text-indigo-200 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-900 transition-all border border-indigo-700/50">
                                    <Percent size={14}/> Edit Tax (Rate / Amount)
                                </button>
                                <button onClick={() => navigate(`/jobs/${id}/expenses`)} className="w-full py-4 bg-white text-indigo-950 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-green-400 hover:text-white transition-all">
                                    <Receipt size={16}/> Manage Costs
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100">
                        <div className="flex justify-between items-center mb-8">
                            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Active Crew</h3>
                            {user?.role === 'super_admin' && (
                                <button onClick={() => setIsEditingCrew(!isEditingCrew)} className="p-2 bg-gray-50 rounded-xl text-gray-400 hover:text-green-600 transition-all">
                                    {isEditingCrew ? <X size={18}/> : <Settings2 size={18}/>}
                                </button>
                            )}
                        </div>
                        {isEditingCrew ? (
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                                {allUsers.map(u => {
                                    const isAssigned = job.employees?.some(e => e.id === u.id);
                                    return (
                                        <button key={u.id} onClick={() => handleAssignCrew(u.id)}
                                            className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all border-2 ${isAssigned ? 'bg-green-50 border-green-200 text-green-800' : 'bg-gray-50 border-transparent text-gray-400'}`}>
                                            <span className="text-[11px] font-black uppercase tracking-tight">{u.name}</span>
                                            {isAssigned && <CheckCircle size={16}/>}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {job.employees?.map(emp => (
                                    <div key={emp.id} className="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                        <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center text-green-600 font-black text-sm">{emp.name.charAt(0)}</div>
                                        <div>
                                            <p className="text-xs font-black text-gray-900 uppercase tracking-tight">{emp.name}</p>
                                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{emp.role}</p>
                                        </div>
                                    </div>
                                ))}
                                {(!job.employees || job.employees.length === 0) && (
                                    <p className="text-[10px] text-center text-gray-300 font-bold uppercase py-4">No crew assigned</p>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Payment Modal */}
            <PaymentModal
                isOpen={isPaymentModalOpen}
                invoice={job.invoice || { id: job.id, total: grandTotalInvoice, amount_paid: 0, balance_due: grandTotalInvoice }}
                onClose={() => setIsPaymentModalOpen(false)}
                onSubmit={handlePaymentSubmit}
            />

            {/* Edit Tax Modal */}
            <EditTaxModal
                isOpen={isTaxModalOpen}
                invoice={job.invoice || { id: job.id, subtotal: subtotal, tax_rate: taxRate * 100, tax: taxAmount }}
                onClose={() => setIsTaxModalOpen(false)}
                onSubmit={handleUpdateTaxSubmit}
            />
        </div>
    );
}

function PhotoUploadBox({ title, url, onUpload }) {
    return (
        <div className="space-y-4">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest ml-1">{title}</p>
            <div className="relative group aspect-square rounded-[2.5rem] bg-gray-50 overflow-hidden border-2 border-dashed border-gray-200 flex items-center justify-center">
                {url ? (
                    <img src={url} className="w-full h-full object-cover" alt={title}/>
                ) : (
                    <label className="cursor-pointer flex flex-col items-center gap-3 text-gray-300 hover:text-green-500 transition-colors">
                        <Camera size={40}/>
                        <span className="text-[10px] font-black uppercase tracking-widest text-center px-4">Upload {title}</span>
                        <input type="file" className="hidden" onChange={onUpload}/>
                    </label>
                )}
            </div>
        </div>
    );
}
