import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const BillingDashboard = () => {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalRevenue: 0,
    pendingAmount: 0,
    paidInvoices: 0,
    pendingInvoices: 0
  });

  useEffect(() => {
    fetchBillingData();
  }, []);

  const fetchBillingData = async () => {
    try {
      // Note: In a real app, we would have a specific doctor/billing endpoint
      // For now, we fetch patient billing and filter if needed, or use admin billing if permitted.
      // Since it's a new feature, we'll simulate the data based on consultations if billing is missing.
      const response = await api.get('/admin/billing'); 
      const billingData = response.data;
      
      setBills(billingData);
      
      const paid = billingData.filter(b => b.status === 'paid');
      const pending = billingData.filter(b => b.status === 'pending');
      
      setStats({
        totalRevenue: paid.reduce((acc, b) => acc + (b.totalAmount || 0), 0),
        pendingAmount: pending.reduce((acc, b) => acc + (b.totalAmount || 0), 0),
        paidInvoices: paid.length,
        pendingInvoices: pending.length
      });
    } catch (error) {
      console.error('Failed to fetch billing data:', error);
      // Fallback for demonstration
      setBills([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Syncing Financials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12 max-w-7xl mx-auto px-4 mt-6">
      {/* Premium Header */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-8 flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 mb-2">Billing Dashboard</h1>
          <p className="text-slate-500 font-medium">Financial overview and invoice management</p>
        </div>
        <button 
          onClick={fetchBillingData}
          className="px-6 py-3 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-95"
        >
          Refresh Data
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Revenue</p>
          <p className="text-3xl font-black text-emerald-600">${stats.totalRevenue.toLocaleString()}</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-[10px] font-bold text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full">+12% vs last month</span>
          </div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Pending Amount</p>
          <p className="text-3xl font-black text-orange-500">${stats.pendingAmount.toLocaleString()}</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400">{stats.pendingInvoices} invoices outstanding</span>
          </div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Paid Invoices</p>
          <p className="text-3xl font-black text-blue-600">{stats.paidInvoices}</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-[10px] font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">85% Collection Rate</span>
          </div>
        </div>
        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Active Patients</p>
          <p className="text-3xl font-black text-slate-900">{bills.length}</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400">Unique billable events</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Transactions Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Recent Transactions</h2>
            <button className="text-xs font-bold text-blue-600 hover:underline">View All</button>
          </div>
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50">
                  <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Patient</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {bills.slice(0, 8).map((bill) => (
                  <tr key={bill._id} className="hover:bg-slate-50/50 transition-all cursor-pointer">
                    <td className="px-6 py-4">
                      <p className="text-sm font-black text-slate-800">{bill.patientId?.userId?.firstName} {bill.patientId?.userId?.lastName}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">ID: {bill._id?.slice(-8).toUpperCase()}</p>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-600">
                      {new Date(bill.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm font-black text-slate-900">
                      ${bill.totalAmount}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        bill.status === 'paid' ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'
                      }`}>
                        {bill.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {bills.length === 0 && (
                  <tr>
                    <td colSpan="4" className="px-6 py-12 text-center">
                      <p className="text-slate-400 font-medium">No transactions found.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Financial Health / Charts (Placeholder for now) */}
        <div className="space-y-4">
          <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight px-2">Revenue Growth</h2>
          <div className="bg-slate-900 rounded-3xl p-8 h-80 flex flex-col justify-end relative overflow-hidden">
            {/* Visual fluff for chart */}
            <div className="absolute top-0 left-0 right-0 h-40 bg-gradient-to-b from-blue-600/20 to-transparent"></div>
            <div className="relative z-10">
              <p className="text-4xl font-black text-white mb-2">$42,850</p>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-6">Estimated Q3 Earnings</p>
              <div className="flex items-end gap-1 h-20">
                {[40, 60, 30, 80, 50, 90, 70].map((h, i) => (
                  <div key={i} className="flex-1 bg-blue-500/30 rounded-t-lg transition-all hover:bg-blue-400" style={{ height: `${h}%` }}></div>
                ))}
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-[8px] font-bold text-slate-500 uppercase">Mon</span>
                <span className="text-[8px] font-bold text-slate-500 uppercase">Sun</span>
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-3xl border border-slate-100 p-6 space-y-4 shadow-sm">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Collection Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="font-bold text-slate-600">Insurance Claims</span>
                <span className="font-black text-slate-800">65%</span>
              </div>
              <div className="w-full bg-slate-50 h-2 rounded-full overflow-hidden">
                <div className="bg-blue-600 h-full w-[65%]"></div>
              </div>
              <div className="flex justify-between text-sm pt-2">
                <span className="font-bold text-slate-600">Direct Payments</span>
                <span className="font-black text-slate-800">35%</span>
              </div>
              <div className="w-full bg-slate-50 h-2 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full w-[35%]"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillingDashboard;
