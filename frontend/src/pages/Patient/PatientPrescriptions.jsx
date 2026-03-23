import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const PatientPrescriptions = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedPrescription, setExpandedPrescription] = useState(null);
  const [filter, setFilter] = useState('all'); // all, pending, downloaded
  const [verificationStatus, setVerificationStatus] = useState({});

  const fetchPrescriptions = useCallback(async () => {
    try {
      const url = filter === 'all' 
        ? '/patient/prescriptions'
        : `/patient/prescriptions?status=${filter}`;
      const response = await api.get(url);
      setPrescriptions(response.data);
    } catch (error) {
      toast.error('Failed to fetch prescriptions');
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchPrescriptions();
  }, [fetchPrescriptions]);

  const downloadPrescription = async (prescriptionId) => {
    try {
      const response = await api.get(`/patient/prescriptions/${prescriptionId}/download`, {
        responseType: 'blob'
      });
      
      // Create blob link to download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `prescription-${prescriptionId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      
      toast.success('✓ Prescription downloaded successfully!');
      // Mark as downloaded on server and refresh list
      try {
        await markAsDownloaded(prescriptionId);
      } catch (e) {
        // If marking fails, still continue silently
        console.warn('Failed to mark prescription downloaded:', e.message || e);
      }
    } catch (error) {
      console.error('Download prescription failed:', error);
      const msg = error.response?.data?.message || 'Failed to download prescription';
      toast.error(msg);
    }
  };

  const markAsDownloaded = async (prescriptionId) => {
    try {
      await api.patch(`/patient/prescriptions/${prescriptionId}/mark-downloaded`);
      toast.success('✓ Marked as downloaded');
      fetchPrescriptions();
    } catch (error) {
      toast.error('Failed to update prescription status');
    }
  };

  // Format prescription ID (already PRX000001 etc.)
  const formatPrescriptionId = (p) => p?.prescriptionId || p?._id || '';

  const verifyPrescription = async (prescription) => {
    const id = formatPrescriptionId(prescription);
    if (!id || !id.startsWith('PRX')) {
      toast.error('This prescription has no valid public Rx ID');
      return;
    }

    try {
      const response = await api.get(`/verify/prescription/${id}/summary`);
      setVerificationStatus((prev) => ({ ...prev, [prescription._id]: response.data }));
      toast.success('Prescription verification checked');
    } catch (error) {
      const msg = error.response?.data?.message || 'Verification check failed';
      toast.error(msg);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading prescriptions...</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Enhanced Header with Stats */}
      <div className="bg-gradient-to-r from-green-600 to-teal-600 rounded-xl shadow-lg p-8 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold mb-2">
              💊 My Digital Prescriptions
            </h1>
            <p className="text-green-100 text-lg">Verified digital prescriptions with doctor credentials</p>
          </div>
          <div className="text-right">
            <div className="text-5xl font-bold opacity-20">📋</div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="bg-white bg-opacity-20 rounded-lg p-4">
            <p className="text-green-100 text-sm">Total Prescriptions</p>
            <p className="text-3xl font-bold">{prescriptions.length}</p>
          </div>
          <div className="bg-white bg-opacity-20 rounded-lg p-4">
            <p className="text-green-100 text-sm">Downloaded</p>
            <p className="text-3xl font-bold">{prescriptions.filter(p => p.downloaded).length}</p>
          </div>
          <div className="bg-white bg-opacity-20 rounded-lg p-4">
            <p className="text-green-100 text-sm">Pending</p>
            <p className="text-3xl font-bold">{prescriptions.filter(p => !p.downloaded).length}</p>
          </div>
        </div>
      </div>

      {/* Enhanced Filter Buttons */}
      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-lg shadow-md">
        <span className="text-sm font-semibold text-gray-600 self-center">Filter:</span>
        {['all', 'pending', 'downloaded'].map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-5 py-2 rounded-lg text-sm font-bold transition transform hover:scale-105 ${
              filter === status
                ? 'bg-gradient-to-r from-green-600 to-teal-600 text-white shadow-lg'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {status === 'all' && '📋 All Prescriptions'}
            {status === 'pending' && '⏳ Pending Download'}
            {status === 'downloaded' && '✅ Downloaded'}
          </button>
        ))}
      </div>

      {/* Prescriptions List (grouped by date) */}
      <div className="space-y-6">
        {prescriptions.length > 0 ? (
          (() => {
            const grouped = prescriptions.reduce((acc, p) => {
              const key = new Date(p.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
              acc[key] = acc[key] || [];
              acc[key].push(p);
              return acc;
            }, {});
            const dates = Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a));

            return dates.map(dateKey => (
              <div key={dateKey} className="space-y-4">
                {/* Date Section Header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-1 bg-gradient-to-b from-green-600 to-teal-600 rounded-full"></div>
                  <h2 className="text-2xl font-bold text-gray-900">{dateKey}</h2>
                  <span className="ml-auto bg-green-100 text-green-800 px-4 py-2 rounded-full font-semibold">
                    {grouped[dateKey].length} prescription{grouped[dateKey].length > 1 ? 's' : ''}
                  </span>
                </div>

                {/* Prescriptions for this date */}
                {grouped[dateKey].map(prescription => (
                  <div 
                    key={prescription._id} 
                    className={`bg-white rounded-xl shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 border-l-4 ${
                      prescription.downloaded ? 'border-l-green-500' : 'border-l-yellow-500'
                    }`}
                  >
                    {/* Header Section */}
                    <div className={`px-6 py-5 border-b-2 ${
                      prescription.downloaded 
                        ? 'bg-gradient-to-r from-green-50 to-teal-50 border-b-green-200' 
                        : 'bg-gradient-to-r from-yellow-50 to-orange-50 border-b-yellow-200'
                    }`}>
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                              🏥
                            </div>
                            <div>
                              <h3 className="text-lg font-bold text-gray-900">
                                Dr. {prescription.doctorId?.userId?.firstName} {prescription.doctorId?.userId?.lastName}
                              </h3>
                              <p className="text-sm text-gray-600">
                                {prescription.doctorId?.specialization || 'General Practitioner'}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                            <div className="bg-white bg-opacity-60 rounded-lg p-3">
                              <p className="text-xs text-gray-600 font-semibold uppercase">License No</p>
                              <p className="text-sm font-mono font-bold text-blue-700">{prescription.doctorLicenseNumber || 'N/A'}</p>
                            </div>
                            <div className="bg-white bg-opacity-60 rounded-lg p-3">
                              <p className="text-xs text-gray-600 font-semibold uppercase">Rx ID</p>
                              <p className="text-sm font-mono font-bold text-green-700">{formatPrescriptionId(prescription)}</p>
                            </div>
                            <div className="bg-white bg-opacity-60 rounded-lg p-3">
                              <p className="text-xs text-gray-600 font-semibold uppercase">Medicines</p>
                              <p className="text-sm font-bold text-gray-900">{prescription.medicines?.length || 0}</p>
                            </div>
                            <div className="bg-white bg-opacity-60 rounded-lg p-3">
                              <p className="text-xs text-gray-600 font-semibold uppercase">Status</p>
                              <p className={`text-sm font-bold ${prescription.downloaded ? 'text-green-600' : 'text-yellow-600'}`}>
                                {prescription.downloaded ? '✅ Downloaded' : '⏳ Pending'}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="ml-4 flex flex-col gap-2">
                          <button
                            onClick={() => downloadPrescription(prescription._id)}
                            title="Download PDF"
                            className="p-3 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold transition transform hover:scale-110 shadow-md"
                          >
                            📥
                          </button>
                          <button
                            onClick={() => setExpandedPrescription(expandedPrescription === prescription._id ? null : prescription._id)}
                            className="p-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition transform hover:scale-110 shadow-md"
                          >
                            {expandedPrescription === prescription._id ? '▼' : '▶'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Details */}
                    {expandedPrescription === prescription._id && (
                      <div className="px-6 py-6 space-y-6 bg-gradient-to-b from-gray-50 to-white">
                        {/* Quick verification card */}
                        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg p-5 text-white shadow-lg">
                          <p className="text-sm font-semibold mb-2 opacity-90">🔐 PRESCRIPTION VERIFICATION</p>
                          <p className="text-xl font-mono font-bold mb-3">{formatPrescriptionId(prescription)}</p>
                          <p className="text-sm opacity-90">
                            Share this ID with pharmacists to verify authenticity instantly. This prescription is valid for 12 months from issue date.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2 items-center">
                            <button
                              type="button"
                              onClick={() => verifyPrescription(prescription)}
                              className="px-3 py-1.5 rounded bg-white text-blue-700 text-xs font-semibold hover:bg-blue-50"
                            >
                              Check Verification Status
                            </button>
                            {verificationStatus[prescription._id] && (
                              <span className={`text-xs font-semibold px-2 py-1 rounded ${
                                verificationStatus[prescription._id].status === 'active'
                                  ? 'bg-green-100 text-green-700'
                                  : 'bg-red-100 text-red-700'
                              }`}>
                                {verificationStatus[prescription._id].status === 'active' ? 'Active and Verified' : 'Inactive'}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Medicines */}
                        <div>
                          <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <span className="text-2xl">💊</span>Prescribed Medicines
                          </h4>
                          <div className="space-y-3">
                            {prescription.medicines?.length > 0 ? (
                              prescription.medicines.map((medicine, idx) => (
                                <div 
                                  key={idx} 
                                  className="bg-white p-4 rounded-lg border-l-4 border-green-500 hover:shadow-md transition hover:bg-gradient-to-r hover:from-white hover:to-green-50"
                                >
                                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-3">
                                    <div>
                                      <p className="text-xs text-gray-500 font-semibold uppercase">Medicine Name</p>
                                      <p className="text-base font-bold text-gray-900 mt-1">{medicine.name}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-gray-500 font-semibold uppercase">Dosage</p>
                                      <p className="text-base font-bold text-blue-700 mt-1">{medicine.dosage || 'As prescribed'}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-gray-500 font-semibold uppercase">Frequency</p>
                                      <p className="text-base font-bold text-orange-700 mt-1">{medicine.frequency || 'Not specified'}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-gray-500 font-semibold uppercase">Duration</p>
                                      <p className="text-base font-bold text-purple-700 mt-1">{medicine.duration || 'Not specified'}</p>
                                    </div>
                                  </div>
                                  {medicine.instructions && (
                                    <div className="pt-3 border-t border-gray-200">
                                      <p className="text-xs text-gray-500 font-semibold uppercase mb-1">📝 Instructions:</p>
                                      <p className="text-sm text-gray-700 bg-blue-50 p-2 rounded">{medicine.instructions}</p>
                                    </div>
                                  )}
                                </div>
                              ))
                            ) : (
                              <p className="text-gray-500">No medicines listed</p>
                            )}
                          </div>
                        </div>

                        {/* Doctor's Notes */}
                        {prescription.notes && (
                          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 p-5 rounded-lg border-l-4 border-yellow-500">
                            <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                              <span className="text-xl">📋</span>Doctor's Notes & Instructions
                            </h4>
                            <p className="text-gray-700 whitespace-pre-wrap text-sm leading-relaxed">{prescription.notes}</p>
                          </div>
                        )}

                        {/* Diagnosis Info */}
                        {prescription.diagnosis && (
                          <div className="bg-gradient-to-r from-red-50 to-pink-50 p-5 rounded-lg border-l-4 border-red-500">
                            <h4 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                              <span className="text-xl">🏥</span>Diagnosis
                            </h4>
                            <p className="text-gray-700 text-sm">{prescription.diagnosis}</p>
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex gap-3 pt-4 border-t-2 border-gray-200">
                          <button
                            onClick={() => downloadPrescription(prescription._id)}
                            className="flex-1 bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700 text-white px-4 py-3 rounded-lg font-bold transition transform hover:scale-105 shadow-md flex items-center justify-center gap-2"
                          >
                            📥 Download PDF
                          </button>
                          {!prescription.downloaded && (
                            <button
                              onClick={() => markAsDownloaded(prescription._id)}
                              className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-4 py-3 rounded-lg font-bold transition transform hover:scale-105 shadow-md flex items-center justify-center gap-2"
                            >
                              ✅ Mark as Downloaded
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Collapsed View */}
                    {expandedPrescription !== prescription._id && (
                      <div className="px-6 py-4 bg-gray-50 flex items-center justify-between">
                        <div className="flex gap-6">
                          <div className="text-center">
                            <p className="text-xs text-gray-500 font-semibold">MEDICINES</p>
                            <p className="text-2xl font-bold text-gray-900">{prescription.medicines?.length || 0}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-xs text-gray-500 font-semibold">PRESCRIPTION DATE</p>
                            <p className="text-sm font-bold text-gray-900">{new Date(prescription.createdAt).toLocaleTimeString()}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setExpandedPrescription(prescription._id)}
                          className="text-indigo-600 hover:text-indigo-800 font-bold transition"
                        >
                          View Details →
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ));
          })()
        ) : (
          <div className="bg-gradient-to-b from-gray-50 to-white rounded-xl p-16 text-center shadow-md border-2 border-dashed border-gray-300">
            <div className="text-6xl mb-4">💊</div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">No Prescriptions Found</h3>
            <p className="text-gray-600 text-lg mb-4">
              {filter === 'all' 
                ? "You don't have any prescriptions yet. Your doctor's prescriptions will appear here once they're issued."
                : `You don't have any ${filter} prescriptions.`}
            </p>
            <p className="text-sm text-gray-500">
              Prescriptions will be automatically sent to you after your consultation with the doctor.
            </p>
          </div>
        )}
      </div>

      {/* Enhanced Information Section */}
      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-xl shadow-xl p-8 text-white">
        <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
          🔐 Digital Prescription System
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <h4 className="text-lg font-bold mb-4 flex items-center gap-2">
              <span className="text-2xl">✓</span>For Patients:
            </h4>
            <ul className="space-y-2 text-indigo-100">
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Clear, verified prescriptions with doctor credentials</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Unique ID for each prescription</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Download PDF for offline access</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Full prescription history record</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Secure digital verification</span>
              </li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="text-lg font-bold mb-4 flex items-center gap-2">
              <span className="text-2xl">✓</span>For Pharmacies:
            </h4>
            <ul className="space-y-2 text-indigo-100">
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Instant verification with prescription ID</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Verify doctor credentials & license</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Eliminate forged prescriptions</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Automatic records & full traceability</span>
              </li>
              <li className="flex gap-3">
                <span className="text-lg">✅</span>
                <span>Secure patient data protection</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Quick Tips */}
        <div className="mt-8 bg-white bg-opacity-10 rounded-lg p-5 border border-white border-opacity-20">
          <h4 className="font-bold mb-3 flex items-center gap-2">
            <span>💡</span>Quick Tips:
          </h4>
          <ul className="text-sm space-y-1 text-indigo-100">
            <li>• Always download your prescriptions as backup</li>
            <li>• Share the prescription ID with your pharmacist for quick verification</li>
            <li>• Keep your downloaded PDFs safe for future reference</li>
            <li>• All prescriptions are valid for 12 months from issue date</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default PatientPrescriptions;
