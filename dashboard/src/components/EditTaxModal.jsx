import React, { useState, useEffect } from 'react';
import { Percent, X, Check, Loader2 } from 'lucide-react';

export default function EditTaxModal({ isOpen, onClose, onSubmit, invoice }) {
  const currentSubtotal = parseFloat(invoice?.subtotal || 0);
  const currentTaxRate = parseFloat(invoice?.tax_rate || 0);
  const currentTaxAmount = parseFloat(invoice?.tax || 0);

  const [taxRate, setTaxRate] = useState(currentTaxRate.toString());
  const [customTaxAmount, setCustomTaxAmount] = useState(currentTaxAmount.toString());
  const [useCustomTax, setUseCustomTax] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (invoice) {
      setTaxRate((invoice.tax_rate ?? 0).toString());
      setCustomTaxAmount((invoice.tax ?? 0).toString());
    }
  }, [invoice, isOpen]);

  if (!isOpen || !invoice) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = useCustomTax
        ? { tax: parseFloat(customTaxAmount) || 0 }
        : { tax_rate: parseFloat(taxRate) || 0 };

      await onSubmit(payload);
      onClose();
    } catch (err) {
      console.error("Tax update error:", err);
      const serverMsg = err.response?.data?.message || err.response?.data?.error || err.message;
      setError(serverMsg ? `Failed to update tax: ${serverMsg}` : 'Failed to update tax.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-[2rem] shadow-2xl max-w-md w-full p-8 border border-gray-100 relative overflow-hidden">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-100 text-indigo-600 rounded-2xl">
              <Percent size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900 tracking-tight uppercase">Edit Invoice Tax</h3>
              <p className="text-xs font-bold text-gray-400">Invoice #{invoice.invoice_number || invoice.id}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-900 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Subtotal Info */}
        <div className="bg-gray-50 rounded-2xl p-4 mb-6 border border-gray-100 flex justify-between items-center">
          <span className="text-xs font-bold text-gray-500">Invoice Subtotal:</span>
          <span className="text-sm font-black text-gray-900">${currentSubtotal.toFixed(2)}</span>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-xs font-bold rounded-xl border border-red-100">
              {error}
            </div>
          )}

          {/* Toggle Rate vs Custom Amount */}
          <div className="flex bg-gray-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setUseCustomTax(false)}
              className={`flex-1 py-2 text-xs font-black rounded-lg uppercase tracking-wider transition-all ${!useCustomTax ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400'}`}
            >
              Tax Rate (%)
            </button>
            <button
              type="button"
              onClick={() => setUseCustomTax(true)}
              className={`flex-1 py-2 text-xs font-black rounded-lg uppercase tracking-wider transition-all ${useCustomTax ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400'}`}
            >
              Custom Tax ($)
            </button>
          </div>

          {!useCustomTax ? (
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                Tax Rate Percentage (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl font-black text-gray-900 outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm"
                  placeholder="e.g. 13"
                />
                <span className="absolute right-4 top-3.5 text-gray-400 font-black">%</span>
              </div>
              <p className="text-[10px] text-gray-400 font-bold mt-1">
                Calculated Tax Amount: ${((currentSubtotal * (parseFloat(taxRate) || 0)) / 100).toFixed(2)}
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
                Direct Tax Amount ($)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-3.5 text-gray-400 font-black">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={customTaxAmount}
                  onChange={(e) => setCustomTaxAmount(e.target.value)}
                  className="w-full pl-8 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl font-black text-gray-900 outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm"
                  placeholder="0.00"
                />
              </div>
              <p className="text-[10px] text-gray-400 font-bold mt-1">Set tax amount directly (or 0 for tax-exempt)</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3.5 bg-gray-100 text-gray-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3.5 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {submitting ? 'Saving...' : 'Save Tax'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
