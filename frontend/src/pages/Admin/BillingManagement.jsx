import React, { useState, useEffect, useCallback, useContext } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const BillingManagement = () => {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [billings, setBillings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBilling, setEditingBilling] = useState(null);
  const [filters, setFilters] = useState({
    paymentStatus: '',
    date: ''
  });
  const [insights, setInsights] = useState(null);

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

  const fetchBillingInsights = useCallback(async () => {
    try {
      const response = await api.get('/admin/billings/insights?months=6');
      setInsights(response.data);
    } catch (error) {
      toast.error('Failed to fetch billing insights');
    }
  }, []);

  useEffect(() => {
    fetchBillingInsights();
  }, [fetchBillingInsights]);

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
      fetchBillingInsights();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save billing');
    }
  };

  const handleEdit = (billing) => {
    setEditingBilling(billing);
    setFormData({
      patientId: billing.patientId?._id || billing.patientId || '',
      appointmentId: billing.appointmentId?._id || billing.appointmentId || '',
      amount: billing.totalAmount || billing.amount || '',
      description: billing.notes || billing.description || '',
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
      fetchBillingInsights();
    } catch (error) {
      toast.error('Failed to update payment status');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">💰 Billing Management</h1>
        <div className="flex gap-3">
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
          >
            Create Bill
          </button>
          <button
            onClick={handleLogout}
            className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition flex items-center gap-2"
          >
            🚪 Logout
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Status</label>
            <select
              name="paymentStatus"
              value={filters.paymentStatus}
              onChange={handleFilterChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              type="date"
              name="date"
              value={filters.date}
              onChange={handleFilterChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* New Performance + Billing Insights */}
      {insights && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
              <p className="text-xs text-gray-500 uppercase">Total Billed</p>
              <p className="text-xl font-bold text-gray-900">${insights.kpis.totalBilled.toFixed(2)}</p>
            </div>
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
              <p className="text-xs text-gray-500 uppercase">Collected</p>
              <p className="text-xl font-bold text-gray-900">${insights.kpis.totalCollected.toFixed(2)}</p>
            </div>
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-purple-500">
              <p className="text-xs text-gray-500 uppercase">Collection Rate</p>
              <p className="text-xl font-bold text-gray-900">{insights.kpis.collectionRate}%</p>
            </div>
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-orange-500">
              <p className="text-xs text-gray-500 uppercase">Outstanding</p>
              <p className="text-xl font-bold text-gray-900">${insights.kpis.totalOutstanding.toFixed(2)}</p>
            </div>
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
              <p className="text-xs text-gray-500 uppercase">Overdue</p>
              <p className="text-xl font-bold text-gray-900">${insights.kpis.overdueAmount.toFixed(2)}</p>
              <p className="text-xs text-red-600">{insights.kpis.overdueBills} bills</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-lg shadow">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">6-Month Billing Trend</h3>
              <div className="space-y-2">
                {insights.monthlyTrend.map((m) => (
                  <div key={m.key} className="flex justify-between text-sm border-b pb-2">
                    <span className="font-medium text-gray-700">{m.label}</span>
                    <span className="text-gray-500">Billed: ${m.billed.toFixed(0)}</span>
                    <span className="text-green-600">Collected: ${m.collected.toFixed(0)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Top Outstanding Patients</h3>
              <div className="space-y-2">
                {insights.topOutstandingPatients.length > 0 ? (
                  insights.topOutstandingPatients.map((p) => (
                    <div key={p.patientId} className="flex justify-between text-sm border-b pb-2">
                      <span className="text-gray-700">{p.patientName}</span>
                      <span className="text-red-600 font-semibold">${p.amount.toFixed(2)}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-gray-500">No outstanding patients in selected period.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Due Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {billings.map((billing) => (
                <tr key={billing._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {billing.patientName || `${billing.patientId?.userId?.firstName || ''} ${billing.patientId?.userId?.lastName || ''}`.trim()}
                    </div>
                    <div className="text-sm text-gray-500">
                      {billing.patientEmail || billing.patientId?.userId?.email || 'N/A'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">${(billing.totalAmount ?? billing.amount ?? 0).toFixed(2)}</div>
                    {billing.paidAmount && (
                      <div className="text-sm text-green-600">Paid: ${Number(billing.paidAmount).toFixed(2)}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      billing.paymentStatus === 'paid'
                        ? 'bg-green-100 text-green-800'
                        : billing.paymentStatus === 'pending'
                        ? 'bg-yellow-100 text-yellow-800'
                        : billing.paymentStatus === 'partial'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {billing.paymentStatus.charAt(0).toUpperCase() + billing.paymentStatus.slice(1)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {billing.dueDate ? new Date(billing.dueDate).toLocaleDateString() : 'N/A'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                    <button
                      onClick={() => handleEdit(billing)}
                      className="text-blue-600 hover:text-blue-900"
                    >
                      Edit
                    </button>
                    {billing.paymentStatus !== 'paid' && (
                      <button
                        onClick={() => updatePaymentStatus(billing._id, 'paid')}
                        className="text-green-600 hover:text-green-900"
                      >
                        Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {editingBilling ? 'Edit Billing' : 'Create New Bill'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Patient ID</label>
                  <input
                    type="text"
                    required
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    value={formData.patientId}
                    onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                    placeholder="Enter patient ID"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Appointment ID (Optional)</label>
                  <input
                    type="text"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    value={formData.appointmentId}
                    onChange={(e) => setFormData({ ...formData, appointmentId: e.target.value })}
                    placeholder="Enter appointment ID"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Amount ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Paid Amount ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      value={formData.paidAmount}
                      onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Description</label>
                  <textarea
                    rows={3}
                    required
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Payment Status</label>
                    <select
                      required
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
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
                    <label className="block text-sm font-medium text-gray-700">Due Date</label>
                    <input
                      type="date"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                  <select
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  >
                    <option value="">Select Method</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="insurance">Insurance</option>
                  </select>
                </div>
                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    {editingBilling ? 'Update' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BillingManagement;
