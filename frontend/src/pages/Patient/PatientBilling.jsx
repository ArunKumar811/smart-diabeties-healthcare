import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { loadRazorpayScript, openRazorpayCheckout } from '../../services/razorpay';

const formatCurrency = (value) =>
  `INR ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const PatientBilling = () => {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingBillId, setPayingBillId] = useState(null);
  const [showUPIModal, setShowUPIModal] = useState(false);
  const [upiMethod, setUpiMethod] = useState('qr'); // 'qr' or 'manual'
  const [upiId, setUpiId] = useState('');
  const [selectedBill, setSelectedBill] = useState(null);
  const [processingUPI, setProcessingUPI] = useState(false);

  const fetchBills = async () => {
    try {
      const response = await api.get('/patient/bills');
      setBills(response.data || []);
    } catch (error) {
      toast.error('Failed to fetch bills');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, []);

  const totals = useMemo(() => {
    return bills.reduce(
      (acc, bill) => {
        acc.total += Number(bill.totalAmount || bill.amount || 0);
        acc.paid += Number(bill.paidAmount || 0);
        acc.pending += Number(bill.remainingAmount || 0);
        return acc;
      },
      { total: 0, paid: 0, pending: 0 }
    );
  }, [bills]);

  const downloadInvoice = async (billId, status = '') => {
    try {
      const response = await api.get(`/patient/bills/${billId}/invoice?status=${status}`, {
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice-${billId}${status ? '-' + status : ''}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      if (!status) toast.success('Invoice downloaded');
    } catch (error) {
      console.error('Invoice download error:', error);
      const message = error?.response?.data?.message || error?.message || 'Failed to download invoice';
      toast.error(`Download failed: ${message}`);
    }
  };

  const payBill = async (bill) => {
    const dueAmount = Number(bill.remainingAmount || 0);
    if (dueAmount <= 0 || bill.paymentStatus === 'paid') {
      toast.info('This bill is already paid');
      return;
    }

    // Show UPI method selection modal
    setSelectedBill(bill);
    setShowUPIModal(true);
    setUpiMethod('qr');
    setUpiId('');
  };

  const handleManualUPIPayment = async () => {
    if (!upiId.trim()) {
      toast.error('Please enter a valid UPI ID');
      return;
    }

    // Validate UPI ID format (basic validation)
    const upiRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z]{2,}$/;
    if (!upiRegex.test(upiId)) {
      toast.error('Invalid UPI ID format. Use format like: yourname@bankname');
      return;
    }

    setProcessingUPI(true);
    try {
      setShowUPIModal(false);
      setPayingBillId(selectedBill._id);

      // Send manual UPI payment request to backend
      const response = await api.post(`/patient/bills/${selectedBill._id}/manual-upi-payment`, {
        upiId: upiId.trim()
      });

      if (response.data.success) {
        toast.success('UPI payment initiated. Please complete the transaction on your device.');
        await fetchBills();
      } else {
        toast.error(response.data.message || 'Failed to initiate UPI payment');
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to process UPI payment');
    } finally {
      setProcessingUPI(false);
      setPayingBillId(null);
      setUpiId('');
    }
  };

  const handleQRPayment = async () => {
    const dueAmount = Number(selectedBill.remainingAmount || 0);
    if (dueAmount <= 0 || selectedBill.paymentStatus === 'paid') {
      toast.info('This bill is already paid');
      setShowUPIModal(false);
      return;
    }

    setShowUPIModal(false);
    setPayingBillId(selectedBill._id);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded) {
        toast.error('Unable to load Razorpay checkout');
        return;
      }

      const orderResp = await api.post(`/patient/bills/${selectedBill._id}/create-order`);
      const { keyId, order } = orderResp.data || {};

      if (!keyId || !order?.id) {
        toast.error('Unable to initialize payment');
        return;
      }

      const user = JSON.parse(localStorage.getItem('user') || '{}');

      const paymentResp = await openRazorpayCheckout({
        key: keyId,
        order,
        prefill: {
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          email: user.email || '',
          contact: user.phone || ''
        },
        notes: {
          billId: selectedBill.billId || selectedBill._id
        }
      });

      if (paymentResp.error) {
        toast.error(`Payment failed: ${paymentResp.message}`);
        downloadInvoice(selectedBill._id, 'failed');
        return;
      }

      await api.post(`/patient/bills/${selectedBill._id}/verify-payment`, paymentResp);
      toast.success('Payment successful');
      downloadInvoice(selectedBill._id);
      await fetchBills();
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        'Payment failed';
      toast.error(message);
    } finally {
      setPayingBillId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* UPI Method Selection Modal */}
      {showUPIModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-lg">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Choose Payment Method</h2>

            <div className="space-y-4 mb-8">
              {/* QR Code Option */}
              <label className="flex items-start p-4 border-2 rounded-xl cursor-pointer transition" 
                     style={{ borderColor: upiMethod === 'qr' ? '#2563eb' : '#e2e8f0', backgroundColor: upiMethod === 'qr' ? '#eff6ff' : '#f8fafc' }}>
                <input
                  type="radio"
                  name="payment-method"
                  value="qr"
                  checked={upiMethod === 'qr'}
                  onChange={(e) => setUpiMethod(e.target.value)}
                  className="mt-1 mr-3 w-4 h-4"
                />
                <div>
                  <p className="font-semibold text-slate-900">Scan QR Code</p>
                  <p className="text-xs text-slate-500 mt-1">Scan with any UPI app (Google Pay, PhonePe, etc.)</p>
                </div>
              </label>

              {/* Manual UPI Option */}
              <label className="flex items-start p-4 border-2 rounded-xl cursor-pointer transition" 
                     style={{ borderColor: upiMethod === 'manual' ? '#2563eb' : '#e2e8f0', backgroundColor: upiMethod === 'manual' ? '#eff6ff' : '#f8fafc' }}>
                <input
                  type="radio"
                  name="payment-method"
                  value="manual"
                  checked={upiMethod === 'manual'}
                  onChange={(e) => setUpiMethod(e.target.value)}
                  className="mt-1 mr-3 w-4 h-4"
                />
                <div>
                  <p className="font-semibold text-slate-900">Enter UPI ID</p>
                  <p className="text-xs text-slate-500 mt-1">Enter your UPI ID manually (e.g., yourname@bankname)</p>
                </div>
              </label>
            </div>

            {/* Manual UPI Input */}
            {upiMethod === 'manual' && (
              <div className="mb-6">
                <input
                  type="text"
                  placeholder="Enter UPI ID (e.g., yourname@okhdfcbank)"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full px-4 py-2 border-2 border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
                />
                <p className="text-xs text-slate-500 mt-2">Common formats: name@bankname, number@upi, etc.</p>
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => setShowUPIModal(false)}
                className="flex-1 px-4 py-2 rounded-lg border-2 border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => upiMethod === 'manual' ? handleManualUPIPayment() : handleQRPayment()}
                disabled={processingUPI || (upiMethod === 'manual' && !upiId.trim())}
                className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {processingUPI ? 'Processing...' : 'Proceed'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#0f4c5c] rounded-2xl p-8 text-white shadow-lg">
        <h1 className="text-3xl font-bold mb-2">Billing</h1>
        <p className="text-blue-100 opacity-90">Manage invoices and pay securely with Razorpay.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Total</p>
          <p className="text-xl font-bold text-slate-900">{formatCurrency(totals.total)}</p>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Paid</p>
          <p className="text-xl font-bold text-emerald-700">{formatCurrency(totals.paid)}</p>
        </div>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Pending</p>
          <p className="text-xl font-bold text-orange-700">{formatCurrency(totals.pending)}</p>
        </div>
      </div>

      <div className="space-y-4">
        {bills.length > 0 ? (
          bills.map((bill) => (
            <div key={bill._id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
              <div className="flex flex-col lg:flex-row justify-between gap-6">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase">Bill ID</p>
                  <p className="text-lg font-bold text-slate-800">{bill.billId || `BILL${bill._id.slice(-6).toUpperCase()}`}</p>
                  <p className="text-sm text-slate-500">{new Date(bill.createdAt).toLocaleDateString()}</p>
                </div>

                <div className="text-right min-w-[220px]">
                  <p className="text-2xl font-black text-slate-900">{formatCurrency(bill.totalAmount || bill.amount)}</p>
                  <p className="text-xs text-emerald-700 font-semibold">Paid: {formatCurrency(bill.paidAmount || 0)}</p>
                  <p className="text-xs text-orange-700 font-semibold">Pending: {formatCurrency(bill.remainingAmount || 0)}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${bill.paymentStatus === 'paid'
                      ? 'bg-emerald-100 text-emerald-700'
                      : bill.paymentStatus === 'overdue'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-orange-100 text-orange-700'
                    }`}
                >
                  {bill.paymentStatus}
                </span>

                <button
                  onClick={() => downloadInvoice(bill._id)}
                  className="text-blue-600 hover:text-blue-700 text-xs font-bold underline underline-offset-4"
                >
                  Download Receipt
                </button>

                {bill.paymentStatus !== 'paid' && (
                  <button
                    onClick={() => payBill(bill)}
                    disabled={payingBillId === bill._id}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-60"
                  >
                    {payingBillId === bill._id ? 'Processing...' : 'Pay Now'}
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-100">
            <p className="text-slate-500 font-medium">No billing records found</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PatientBilling;
