import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const PatientBilling = () => {
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBills();
  }, []);

  const fetchBills = async () => {
    try {
      const response = await api.get('/patient/bills');
      setBills(response.data);
    } catch (error) {
      toast.error('Failed to fetch bills');
    } finally {
      setLoading(false);
    }
  };

  const downloadInvoice = async (billId) => {
    try {
      const response = await api.get(`/patient/bills/${billId}/invoice`, {
        responseType: 'blob'
      });

      // Create a blob link to download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice-${billId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success('Invoice downloaded');
    } catch (error) {
      toast.error('Failed to download invoice');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading bills...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Billing & Payment
        </h1>
        <p className="text-gray-600">View your bills and payment history</p>
      </div>

      {/* Bills List */}
      <div className="bg-white shadow overflow-hidden sm:rounded-md">
        <ul className="divide-y divide-gray-200">
          {bills.length > 0 ? (
            bills.map((bill) => (
              <li key={bill._id}>
                <div className="px-4 py-4 sm:px-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                          <span className="text-sm font-medium text-gray-700">
                            $
                          </span>
                        </div>
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">
                          Bill #{bill._id.slice(-8)}
                        </div>
                        <div className="text-sm text-gray-500">
                          {bill.appointmentId ? 'Appointment Fee' : 'Medical Service'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {new Date(bill.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <div className="text-sm font-medium text-gray-900">
                          ${bill.amount?.toFixed(2)}
                        </div>
                        <div className="text-sm text-gray-500">
                          {bill.appointmentId?.doctorId?.userId && (
                            <>Dr. {bill.appointmentId.doctorId.userId.firstName} {bill.appointmentId.doctorId.userId.lastName}</>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          bill.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' :
                          bill.paymentStatus === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          bill.paymentStatus === 'overdue' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {bill.paymentStatus}
                        </span>
                        <button
                          onClick={() => downloadInvoice(bill._id)}
                          className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                  {bill.description && (
                    <div className="mt-2">
                      <p className="text-sm text-gray-600">
                        <strong>Description:</strong> {bill.description}
                      </p>
                    </div>
                  )}
                  {bill.paymentDate && (
                    <div className="mt-2">
                      <p className="text-sm text-gray-600">
                        <strong>Payment Date:</strong> {new Date(bill.paymentDate).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                </div>
              </li>
            ))
          ) : (
            <li>
              <div className="px-4 py-8 text-center text-gray-500">
                No bills found
              </div>
            </li>
          )}
        </ul>
      </div>

      {/* Summary */}
      {bills.length > 0 && (
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
              Billing Summary
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {bills.filter(bill => bill.paymentStatus === 'paid').length}
                </div>
                <div className="text-sm text-gray-500">Paid Bills</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">
                  {bills.filter(bill => bill.paymentStatus === 'pending').length}
                </div>
                <div className="text-sm text-gray-500">Pending Bills</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  ${bills.filter(bill => bill.paymentStatus === 'paid').reduce((sum, bill) => sum + (bill.amount || 0), 0).toFixed(2)}
                </div>
                <div className="text-sm text-gray-500">Total Paid</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientBilling;