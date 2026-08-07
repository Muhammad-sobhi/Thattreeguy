import React, { useState } from 'react';
import { DollarSign, X, Check, Loader2 } from 'lucide-react';

export default function PaymentModal({ isOpen, onClose, onSubmit, invoice, title = "Record Payment" }) {
  if (!isOpen || !invoice) return null;

  const total = parseFloat(invoice.total || 0);
  const amountPaid = parseFloat(invoice.amount_paid || 0);
  const balanceDue = parseFloat(invoice.balance_due ?? (total - amountPaid));
  
  const [paymentAmount, setPaymentAmount] = useState(balanceDue > 0 ? balanceDue.toString() : total.toString());
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amt = parseFloat(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      setError('Please enter a valid payment amount.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(amt, paymentMethod);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-[2rem] shadow-2xl max-w-md w-full p-8 border border-gray-100 relative overflow-hidden">
        
        {/* Modal Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-green-100 text-green-600 rounded-2xl">
              <DollarSign size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900 tracking-tight uppercase">{title}</h3>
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

        {/* Invoice Summary Box */}
        <div className="bg-gray-50 rounded-2xl p-4 mb-6 space-y-2 border border-gray-100">
          <div className="flex justify-between text-xs font-bold text-gray-500">
            <span>Total Amount:</span>
            <span className="font-black text-gray-900">${total.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-xs font-bold text-gray-500">
            <span>Already Paid:</span>
            <span className="font-black text-green-600">${amountPaid.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-xs font-bold pt-2 border-t border-gray-200/60">
            <span className="text-gray-900 font-black">Remaining Balance Due:</span>
            <span className="font-black text-amber-600">${balanceDue.toFixed(2)}</span>
          </div>
        </div>

        {/* Payment Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-xs font-bold rounded-xl border border-red-100">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
              Payment Amount Received ($)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-3.5 text-gray-400 font-black">$</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={balanceDue > 0 ? balanceDue : total}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                required
                className="w-full pl-8 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl font-black text-gray-900 outline-none focus:ring-2 focus:ring-green-500 focus:bg-white transition-all"
                placeholder="0.00"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl font-bold text-gray-900 outline-none focus:ring-2 focus:ring-green-500 focus:bg-white transition-all text-xs"
            >
              <option value="cash">Cash</option>
              <option value="check">Check</option>
              <option value="credit_card">Credit Card</option>
              <option value="e_transfer">E-Transfer / Bank</option>
            </select>
          </div>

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
              className="flex-1 py-3.5 bg-green-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-green-700 transition-all shadow-lg shadow-green-100 flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {submitting ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
