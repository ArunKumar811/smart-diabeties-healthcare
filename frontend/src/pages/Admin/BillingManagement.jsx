import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';

const BillingManagement = () => {
  const navigate = useNavigate();
  const [billings, setBillings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBilling, setEditingBilling] = useState(null);
  const [filters, setFilters] = useState({
    paymentStatus: '',
    date: ''
  });

  const [formData, setFormData] = useState({
    patientId: '',
    appointmentId: '',
    amount: '',
    description: '',
    paymentStatus: 'pending',
    paymentMethod: '',
    paidAmount: '',
    dueDate: ''
  });

  const fetchBillings = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filters.paymentStatus) params.append('paymentStatus', filters.paymentStatus);
      if (filters.date) params.append('date', filters.date);

      const response = await api.get(`/admin/billings?${params.toString()}`);
      setBillings(response.data);
    } catch (error) {
      toast.error('Failed to fetch billings');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBillings();
  }, [fetchBillings]);

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value
    });
  };

  const resetForm = () => {
    setFormData({
      patientId: '',
      appointmentId: '',
      amount: '',
      description: '',
      paymentStatus: 'pending',
      paymentMethod: '',
      paidAmount: '',
      dueDate: ''
    });
    setEditingBilling(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingBilling) {
        await api.put(`/admin/billings/${editingBilling._id}`, formData);
        toast.success('Billing updated successfully');
      } else {
        await api.post('/admin/billings', formData);
        toast.success('Billing created successfully');
      }
      setShowModal(false);
      resetForm();
      fetchBillings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save billing');
    }
  };

  const handleEdit = (billing) => {
    setEditingBilling(billing);
    setFormData({
      patientId: billing.patientId?._id || billing.patientId || '',
      appointmentId: billing.appointmentId?._id || billing.appointmentId || '',
      amount: billing.amount || '',
      description: billing.description || '',
      paymentStatus: billing.paymentStatus || 'pending',
      paymentMethod: billing.paymentMethod || '',
      paidAmount: billing.paidAmount || '',
      dueDate: billing.dueDate ? billing.dueDate.split('T')[0] : ''
    });
    setShowModal(true);
  };

  const updatePaymentStatus = async (billingId, newStatus) => {
    try {
      await api.put(`/admin/billings/${billingId}`, { paymentStatus: newStatus });
      toast.success('Payment status updated');
      fetchBillings();
    } catch (error) {
      toast.error('Failed to update payment status');
    }
  };

  const sendReminderEmail = async (billingId) => {
    if (!window.confirm('Send payment reminder email to the patient?')) return;
    try {
      await api.post(`/admin/billings/${billingId}/remind`);
      toast.success('Reminder email sent');
      fetchBillings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send reminder email');
    }
  };

  const canSendReminder = (billing) => {
    if (!billing) return false;
    if (billing.paymentStatus === 'paid' || billing.paymentStatus === 'cancelled') return false;

    const createdAt = billing.createdAt ? new Date(billing.createdAt) : null;
    const lastSentAt = billing.lastNotificationSentAt ? new Date(billing.lastNotificationSentAt) : null;
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (createdAt && (now - createdAt.getTime()) < oneDayMs) return false;
    if (lastSentAt && (now - lastSentAt.getTime()) < oneDayMs) return false;

    const remaining = Number(billing.remainingAmount || 0);
    if (Number.isFinite(remaining) && remaining <= 0) return false;

    return true;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // Calculate Admin Stats
  const totalRevenue = billings.reduce((sum, b) => sum + (b.paidAmount || 0), 0);
  const totalPending = billings.reduce((sum, b) => sum + (b.remainingAmount || 0), 0);
  const paidCount = billings.filter(b => b.paymentStatus === 'paid').length;
  const pendingCount = billings.filter(b => b.paymentStatus === 'pending').length;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Billing Dashboard</h1>
          <p className="text-gray-500 text-sm">Manage patient invoices and financial records</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-2 text-sm"
          >
            <span>+</span> Create New Invoice
          </button>
        </div>
      </div>

      {/* Admin Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: `INR ${totalRevenue.toFixed(2)}`, color: 'text-emerald-600', icon: '💰' },
          { label: 'Pending Collections', value: `INR ${totalPending.toFixed(2)}`, color: 'text-orange-600', icon: '⏳' },
          { label: 'Cleared Invoices', value: paidCount, color: 'text-blue-600', icon: '✅' },
          { label: 'Pending Bills', value: pendingCount, color: 'text-slate-900', icon: '📝' }
        ].map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex justify-between items-start mb-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{stat.label}</p>
              <span className="text-lg">{stat.icon}</span>
            </div>
            <p className={`text-xl font-black ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Payment Status</label>
            <select
              name="paymentStatus"
              value={filters.paymentStatus}
              onChange={handleFilterChange}
              className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5 ml-1">Filter Date</label>
            <input
              type="date"
              name="date"
              value={filters.date}
              onChange={handleFilterChange}
              className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
            />
          </div>
          <button 
            onClick={() => setFilters({ paymentStatus: '', date: '' })}
            className="px-4 py-2.5 text-blue-600 hover:bg-blue-50 rounded-xl text-sm font-bold transition-all"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Billing Cards */}
      <div className="space-y-4">
        {billings.length > 0 ? (
          billings.map((billing) => (
            <div key={billing._id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="flex flex-col lg:flex-row justify-between gap-6">
                {/* Patient & ID */}
                <div className="space-y-4 min-w-[250px]">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase mb-1">Patient Details</p>
                    <p className="text-lg font-black text-slate-800">
                      {billing.patientId?.firstName} {billing.patientId?.lastName}
                    </p>
                    <p className="text-xs font-medium text-slate-500">{billing.patientId?.email}</p>
                  </div>
                  <div className="pt-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase">Bill Reference</p>
                    <p className="text-xs font-mono text-slate-600">BILL{billing._id.slice(-6).toUpperCase()}</p>
                  </div>
                </div>

                {/* Service Details */}
                <div className="flex-1 lg:px-8 lg:border-l lg:border-r border-slate-50">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-2">Invoice Summary</p>
                  <div className="space-y-2">
                    <p className="text-sm text-slate-700 leading-relaxed font-medium">
                      {billing.description || 'Standard Medical Consultation'}
                    </p>
                    <div className="flex gap-4 text-[11px] text-slate-500">
                      <p><span className="font-bold">Issued:</span> {new Date(billing.createdAt).toLocaleDateString()}</p>
                      <p><span className="font-bold">Due:</span> {billing.dueDate ? new Date(billing.dueDate).toLocaleDateString() : 'N/A'}</p>
                    </div>
                  </div>
                </div>

                {/* Financials & Actions */}
                <div className="text-right flex flex-col justify-between items-end min-w-[220px]">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase">Total Amount</p>
                    <p className="text-2xl font-black text-slate-900">INR {(billing.totalAmount || billing.amount || 0).toFixed(2)}</p>
                    <div className="text-[10px] flex gap-3 justify-end font-bold uppercase">
                      <span className="text-emerald-600">Paid: INR {(billing.paidAmount || 0).toFixed(2)}</span>
                      <span className="text-orange-600">Balance: INR {(billing.remainingAmount || 0).toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap justify-end items-center gap-3">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                      billing.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-700' :
                      billing.paymentStatus === 'pending' ? 'bg-orange-100 text-orange-700' :
                      billing.paymentStatus === 'partial' ? 'bg-blue-100 text-blue-700' :
                      'bg-rose-100 text-rose-700'
                    }`}>
                      {billing.paymentStatus}
                    </span>
                    
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(billing)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                        title="Edit Invoice"
                      >
                        <span className="text-sm">✏️</span>
                      </button>
                      {billing.paymentStatus !== 'paid' && (
                        <button
                          onClick={() => updatePaymentStatus(billing._id, 'paid')}
                          className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-bold transition-all"
                        >
                          Mark Paid
                        </button>
                      )}
                      {canSendReminder(billing) && (
                        <button
                          onClick={() => sendReminderEmail(billing._id)}
                          className="px-3 py-1.5 bg-orange-50 text-orange-700 hover:bg-orange-100 rounded-lg text-xs font-bold transition-all"
                          title="Send reminder email (only after 24h)"
                        >
                          Send Email
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-100">
            <p className="text-slate-400 font-medium">No billing records matching your criteria</p>
          </div>
        )}
      </div>

      {/* Modal - Kept largely same but styled with modern inputs */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 overflow-y-auto h-full w-full z-50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative bg-white w-full max-w-lg shadow-2xl rounded-3xl p-8 transform transition-all animate-in fade-in zoom-in duration-300">
            <div className="mb-6">
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">
                {editingBilling ? 'Edit Invoice' : 'New Medical Invoice'}
              </h3>
              <p className="text-slate-500 text-sm">Fill in the details below to generate an invoice.</p>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Patient ID</label>
                  <input
                    type="text"
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
                    value={formData.patientId}
                    onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Appointment (ID)</label>
                  <input
                    type="text"
                    className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
                    value={formData.appointmentId}
                    onChange={(e) => setFormData({ ...formData, appointmentId: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Total Amount (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Paid to Date (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
                    value={formData.paidAmount}
                    onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Description</label>
                <textarea
                  rows={2}
                  required
                  className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium resize-none"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Payment Status</label>
                  <select
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
                    value={formData.paymentStatus}
                    onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="partial">Partial</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase ml-1 mb-1">Valid Until (Due)</label>
                  <input
                    type="date"
                    className="w-full px-4 py-2.5 bg-slate-50 border-transparent rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-6 border-t border-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-50 rounded-xl transition-all"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="px-8 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all"
                >
                  {editingBilling ? 'Confirm Changes' : 'Generate Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillingManagement;
