import React, { useEffect, useState } from 'react';
import { 
  FileText, DollarSign, CheckCircle2, 
  Clock, ArrowUpRight, Search, Filter, Download, ExternalLink, Percent, RotateCcw, Trash2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import PaymentModal from './PaymentModal';
import EditTaxModal from './EditTaxModal';

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState(null);
  const [selectedInvoiceForTax, setSelectedInvoiceForTax] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      const res = await api.get('/invoices');
      setInvoices(res.data);
    } catch (err) {
      console.error("Failed to fetch invoices");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateTaxSubmit = async (payload) => {
    if (!selectedInvoiceForTax) return;
    await api.put(`/invoices/${selectedInvoiceForTax.id}`, payload);
    fetchInvoices();
  };

  const handleDownloadInvoice = async (inv) => {
    try {
      const invoiceId = inv.id;
      if (!invoiceId) return alert("No invoice ID found.");
      
      const response = await api.get(`/invoices/${invoiceId}/download`, {
        responseType: 'blob', 
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Invoice_${inv.invoice_number || inv.id}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error(err);
      alert("Could not download invoice.");
    }
  };

  const handleMarkAsPaid = (inv) => {
    setSelectedInvoiceForPayment(inv);
  };

  const handleUndoPayment = async (inv) => {
    if (!window.confirm(`Are you sure you want to undo payment for Invoice #${inv.invoice_number || inv.id}? This will reset the status to pending.`)) {
      return;
    }
    try {
      await api.post(`/invoices/${inv.id}/unpay`);
      fetchInvoices();
    } catch (err) {
      alert("Failed to undo payment.");
    }
  };

  const handleDeleteInvoice = async (inv) => {
    if (!window.confirm(`Are you sure you want to delete Invoice #${inv.invoice_number || inv.id}? This action cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/invoices/${inv.id}`);
      fetchInvoices();
    } catch (err) {
      console.error(err);
      alert("Failed to delete invoice.");
    }
  };

  const handlePaymentSubmit = async (paymentAmount, paymentMethod) => {
    if (!selectedInvoiceForPayment) return;
    await api.post(`/invoices/${selectedInvoiceForPayment.id}/pay`, { 
      payment_amount: paymentAmount,
      payment_method: paymentMethod 
    });
    fetchInvoices(); 
  };

  const filteredInvoices = invoices.filter(inv => 
    inv.lead?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return (
    <div className="p-20 text-center font-bold uppercase text-[10px] tracking-widest text-gray-300 animate-pulse">
      Loading Ledger...
    </div>
  );

  return (
    <div className="space-y-6 w-full max-w-full overflow-x-hidden pb-20 px-1">
      
      {/* HEADER */}
      <div className="flex flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-xl font-black text-gray-900 tracking-tight uppercase">Billing Center</h2>
          <p className="text-gray-500 text-xs">Manage invoices, partial payments and tax.</p>
        </div>
      </div>

      {/* STAT CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-[9px] font-black text-gray-400 uppercase tracking-tight">Receivables (Balance Due)</p>
          <p className="text-lg font-black text-gray-900 mt-1">
            ${invoices.reduce((acc, inv) => acc + (inv.status !== 'paid' ? parseFloat(inv.balance_due ?? inv.total) : 0), 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-green-600 p-4 rounded-2xl shadow-lg shadow-green-100 text-white">
          <p className="text-[9px] font-black text-green-100 uppercase tracking-tight text-opacity-80">Collected</p>
          <p className="text-lg font-black mt-1">
            ${invoices.reduce((acc, inv) => acc + (parseFloat(inv.amount_paid || (inv.status === 'paid' ? inv.total : 0))), 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input 
          type="text" 
          placeholder="Invoice # or client..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm"
        />
      </div>

      {/* INVOICES TABLE */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        
        {/* Desktop Table View */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50 text-[9px] font-black uppercase text-gray-400 tracking-wider">
                <th className="px-4 py-3">Client / Reference</th>
                <th className="px-4 py-3">Financials</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="active:bg-gray-50 transition-colors">
                  <td className="px-4 py-4">
                    <p className="font-bold text-gray-900 text-xs leading-tight">
                      {inv.lead?.full_name || 'Walk-in'}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] font-mono font-bold text-gray-400">#{inv.invoice_number}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                        inv.status === 'paid' ? 'bg-green-100 text-green-700' : inv.status === 'partial' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {inv.status === 'partial' ? `Partial ($${inv.amount_paid || 0} Paid)` : inv.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-black text-indigo-600 text-xs">${inv.total}</p>
                    <p className="text-[9px] font-bold text-amber-600">Due: ${inv.balance_due ?? inv.total}</p>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex justify-end gap-2 items-center">
                      {/* DOWNLOAD BUTTON */}
                      <button 
                        onClick={() => handleDownloadInvoice(inv)}
                        className="text-gray-400 hover:text-indigo-600 p-2 rounded-lg hover:bg-gray-50 transition-all active:scale-90"
                        title="Download PDF"
                      >
                        <Download size={16} />
                      </button>

                      {/* REDIRECT TO JOB BUTTON */}
                      {inv.job_id && (
                        <button 
                          onClick={() => navigate(`/jobs/${inv.job_id}`)}
                          className="text-gray-400 hover:text-green-600 p-2 rounded-lg hover:bg-gray-50 transition-all active:scale-90"
                          title="View Project Photos"
                        >
                          <ExternalLink size={16} />
                        </button>
                      )}

                      {/* EDIT TAX BUTTON */}
                      <button 
                        onClick={() => setSelectedInvoiceForTax(inv)}
                        className="text-gray-400 hover:text-indigo-600 p-2 rounded-lg hover:bg-gray-50 transition-all active:scale-90"
                        title="Edit Tax Rate / Amount"
                      >
                        <Percent size={16} />
                      </button>

                      {/* DELETE INVOICE BUTTON */}
                      <button 
                        onClick={() => handleDeleteInvoice(inv)}
                        className="text-gray-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-all active:scale-90"
                        title="Delete Invoice"
                      >
                        <Trash2 size={16} />
                      </button>

                      {/* MARK/PARTIAL PAYMENT & UNDO BUTTON */}
                      {inv.status !== 'paid' ? (
                        <button 
                          onClick={() => handleMarkAsPaid(inv)}
                          className="bg-gray-900 text-white px-2.5 py-1.5 rounded-lg hover:bg-green-600 transition-all inline-flex items-center gap-1 text-[10px] font-bold active:scale-90 shadow-sm"
                          title="Record Payment"
                        >
                          <DollarSign size={14} /> Pay
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="text-green-600 text-xs font-bold px-2 py-1 bg-green-50 rounded-xl inline-flex items-center gap-1">
                            <CheckCircle2 size={15} /> Paid
                          </span>
                          <button
                            onClick={() => handleUndoPayment(inv)}
                            className="bg-amber-50 hover:bg-amber-100 text-amber-700 px-2 py-1 rounded-xl transition-all inline-flex items-center gap-1 text-[10px] font-bold active:scale-90"
                            title="Undo Payment (Reset to Unpaid)"
                          >
                            <RotateCcw size={13} /> Undo
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Responsive Card List View */}
        <div className="block sm:hidden divide-y divide-gray-100">
          {filteredInvoices.map((inv) => (
            <div key={inv.id} className="p-4 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-bold text-gray-900 text-sm leading-snug">
                    {inv.lead?.full_name || 'Walk-in'}
                  </p>
                  <p className="text-[10px] font-mono text-gray-400 mt-0.5">#{inv.invoice_number}</p>
                </div>
                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                  inv.status === 'paid' ? 'bg-green-100 text-green-700' : inv.status === 'partial' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                }`}>
                  {inv.status === 'partial' ? `Partial ($${inv.amount_paid || 0} Paid)` : inv.status}
                </span>
              </div>

              <div className="flex justify-between items-center bg-gray-50 p-2.5 rounded-xl border border-gray-100/80">
                <div>
                  <p className="text-[9px] font-black text-gray-400 uppercase">Total</p>
                  <p className="font-black text-indigo-600 text-sm">${inv.total}</p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] font-black text-gray-400 uppercase">Balance Due</p>
                  <p className="font-black text-amber-600 text-sm">${inv.balance_due ?? inv.total}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1">
                  <button 
                    onClick={() => handleDownloadInvoice(inv)}
                    className="text-gray-500 hover:text-indigo-600 p-2 rounded-lg bg-gray-50 border border-gray-100 active:scale-95"
                    title="Download PDF"
                  >
                    <Download size={16} />
                  </button>

                  {inv.job_id && (
                    <button 
                      onClick={() => navigate(`/jobs/${inv.job_id}`)}
                      className="text-gray-500 hover:text-green-600 p-2 rounded-lg bg-gray-50 border border-gray-100 active:scale-95"
                      title="View Project Photos"
                    >
                      <ExternalLink size={16} />
                    </button>
                  )}

                  <button 
                    onClick={() => setSelectedInvoiceForTax(inv)}
                    className="text-gray-500 hover:text-indigo-600 p-2 rounded-lg bg-gray-50 border border-gray-100 active:scale-95"
                    title="Edit Tax Rate / Amount"
                  >
                    <Percent size={16} />
                  </button>

                  <button 
                    onClick={() => handleDeleteInvoice(inv)}
                    className="text-gray-500 hover:text-red-600 p-2 rounded-lg bg-gray-50 border border-gray-100 active:scale-95"
                    title="Delete Invoice"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {inv.status !== 'paid' ? (
                  <button 
                    onClick={() => handleMarkAsPaid(inv)}
                    className="bg-gray-900 text-white px-4 py-2 rounded-xl hover:bg-green-600 transition-all inline-flex items-center gap-1.5 text-xs font-bold active:scale-95 shadow-sm"
                  >
                    <DollarSign size={14} /> Pay Now
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 text-green-600 text-xs font-bold px-3 py-1 bg-green-50 rounded-xl">
                      <CheckCircle2 size={16} /> Paid
                    </div>
                    <button
                      onClick={() => handleUndoPayment(inv)}
                      className="bg-amber-50 hover:bg-amber-100 text-amber-700 px-3 py-1 rounded-xl transition-all inline-flex items-center gap-1 text-xs font-bold active:scale-95"
                      title="Undo Payment (Reset to Unpaid)"
                    >
                      <RotateCcw size={14} /> Undo
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {filteredInvoices.length === 0 && (
          <div className="p-10 text-center text-gray-400 text-[10px] font-bold uppercase tracking-widest">
            No Records Found
          </div>
        )}
      </div>

      {/* Modern Payment Modal */}
      <PaymentModal
        isOpen={Boolean(selectedInvoiceForPayment)}
        invoice={selectedInvoiceForPayment}
        onClose={() => setSelectedInvoiceForPayment(null)}
        onSubmit={handlePaymentSubmit}
      />

      {/* Edit Tax Modal */}
      <EditTaxModal
        isOpen={Boolean(selectedInvoiceForTax)}
        invoice={selectedInvoiceForTax}
        onClose={() => setSelectedInvoiceForTax(null)}
        onSubmit={handleUpdateTaxSubmit}
      />
    </div>
  );
}
