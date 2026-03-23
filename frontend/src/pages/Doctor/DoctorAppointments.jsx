import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';

const normalizeFilter = (value) => (value === 'review' ? 'needs_review' : value);

const REVIEW_QUEUE_STATUSES = ['pending'];

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'needs_review', label: 'Needs Review' },
  { key: 'reviewed', label: 'Reviewed' },
  { key: 'cancelled', label: 'Cancelled' }
];

const DoctorAppointments = ({ initialFilter = 'all' }) => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(normalizeFilter(initialFilter));
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedAppointment, setExpandedAppointment] = useState(null);
  const [medicalRecords, setMedicalRecords] = useState({});
  const [prescriptions, setPrescriptions] = useState({});
  const [prescriptionForm, setPrescriptionForm] = useState({ medication: '', dosage: '', duration: '', notes: '' });
  const [showPrescriptionForm, setShowPrescriptionForm] = useState(null);
  const [showNotesForm, setShowNotesForm] = useState(null);
  const [doctorNotes, setDoctorNotes] = useState({});

  const fetchMedicalRecords = useCallback(async (patientId) => {
    if (!patientId) return;
    try {
      const response = await api.get(`/doctor/patients/${patientId}/records`);
      // ensure descending order by visitDate so latest is first
      const records = response.data?.medicalRecords || [];
      records.sort((a, b) => new Date(b.visitDate) - new Date(a.visitDate));
      setMedicalRecords(prev => ({
        ...prev,
        [patientId]: records
      }));
    } catch (error) {
      console.error('Failed to fetch medical records', error);
    }
  }, []);

  const fetchPrescriptions = useCallback(async (appointmentId) => {
    try {
      const response = await api.get(`/doctor/appointments/${appointmentId}/prescriptions`);
      setPrescriptions(prev => ({
        ...prev,
        [appointmentId]: response.data?.prescriptions || []
      }));
    } catch (error) {
      console.error('Failed to fetch prescriptions', error);
    }
  }, []);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/doctor/appointments`);
      setAppointments(response.data);
      // Fetch medical records and prescriptions for all appointments
      response.data.forEach(appointment => {
        fetchMedicalRecords(appointment.patientId?._id);
        fetchPrescriptions(appointment._id);
      });
    } catch (error) {
      toast.error('Failed to fetch appointments');
    } finally {
      setLoading(false);
    }
  }, [fetchMedicalRecords, fetchPrescriptions]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  useEffect(() => {
    setFilter(normalizeFilter(initialFilter));
  }, [initialFilter]);

  const markAsReviewed = async (appointmentId) => {
    try {
      await api.patch(`/doctor/appointments/${appointmentId}/status`, { status: 'reviewed' });
      toast.success('Appointment moved to reviewed queue');
      fetchAppointments();
    } catch (error) {
      toast.error('Failed to mark appointment as reviewed');
    }
  };

  const addPrescription = async (appointmentId) => {
    if (!prescriptionForm.medication || !prescriptionForm.dosage || !prescriptionForm.duration) {
      toast.error('Please fill in all prescription fields');
      return;
    }
    try {
      await api.post(`/doctor/prescriptions`, {
        appointmentId,
        patientId: appointments.find(a => a._id === appointmentId)?.patientId?._id,
        medicines: [{
          name: prescriptionForm.medication,
          dosage: prescriptionForm.dosage,
          duration: prescriptionForm.duration,
          instructions: prescriptionForm.notes
        }],
        notes: prescriptionForm.notes
      });
      toast.success('Prescription added successfully');
      setPrescriptionForm({ medication: '', dosage: '', duration: '', notes: '' });
      setShowPrescriptionForm(null);
      fetchPrescriptions(appointmentId);
      fetchAppointments();
    } catch (error) {
      toast.error('Failed to add prescription');
    }
  };

  const saveAppointmentNotes = (appointmentId, notes) => {
    setDoctorNotes(prev => ({
      ...prev,
      [appointmentId]: notes
    }));
    setShowNotesForm(null);
    toast.success('Notes saved locally');
  };

  // Calculate health status based on latest medical record vitals/glucose
  const getHealthStatus = (patientId) => {
    const records = medicalRecords[patientId];
    if (!records || records.length === 0) return { status: 'unknown', critical: false };

    const latest = records[0];
    const glucoseMonitoring = latest?.glucoseMonitoring || {};
    const glucose = latest?.vitalSigns?.glucose ?? glucoseMonitoring?.randomBloodGlucose;
    const temperature = latest?.vitalSigns?.temperature;
    const bpRaw = latest?.vitalSigns?.bloodPressure;
    const systolic = typeof bpRaw === 'string' ? Number(String(bpRaw).split('/')[0]) : undefined;

    const isCritical = (glucose && glucose > 300) || (systolic && systolic > 180) || (temperature && temperature > 39);
    const isWarning = (glucose && glucose > 200) || (systolic && systolic > 140) || (temperature && temperature > 38);

    return {
      status: isCritical ? 'critical' : isWarning ? 'warning' : 'normal',
      critical: isCritical,
      latest: {
        sugarLevel: glucose,
        bloodPressure: bpRaw,
        temperature,
        symptoms: Array.isArray(latest?.symptoms) ? latest.symptoms.join(', ') : latest?.symptoms,
        testDate: glucoseMonitoring?.testDate || latest?.visitDate || latest?.createdAt,
        fastingPlasmaGlucose: glucoseMonitoring?.fastingPlasmaGlucose,
        postprandialGlucose: glucoseMonitoring?.postprandialGlucose,
        randomBloodGlucose: glucoseMonitoring?.randomBloodGlucose,
        hba1c: glucoseMonitoring?.hba1c,
        serumInsulin: glucoseMonitoring?.serumInsulin,
        ogttResult: glucoseMonitoring?.ogttResult
      }
    };
  };

  // Get critical appointments
  const criticalAppointments = appointments.filter(apt => {
    const health = getHealthStatus(apt.patientId?._id);
    return health.critical;
  });

  const matchesFilter = (appointment) => {
    if (filter === 'all') return true;
    if (filter === 'needs_review') return REVIEW_QUEUE_STATUSES.includes(appointment.status);
    return appointment.status === filter;
  };

  let filteredAppointments = appointments.filter(matchesFilter).filter(appointment => {
    const firstName = appointment.patientId?.userId?.firstName || '';
    const lastName = appointment.patientId?.userId?.lastName || '';
    const patientName = `${firstName} ${lastName}`.trim().toLowerCase();
    return patientName.includes(searchTerm.toLowerCase());
  });

  // When viewing reviewed appointments, show date-wise newest-first ordering
  if (filter === 'reviewed') {
    filteredAppointments = filteredAppointments.sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate));
  }

  const groupedAppointments = filteredAppointments.reduce((acc, appointment) => {
    const dateKey = new Date(appointment.appointmentDate).toISOString().slice(0, 10);
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(appointment);
    return acc;
  }, {});

  const sortedDateKeys = Object.keys(groupedAppointments).sort((a, b) =>
    filter === 'reviewed' ? new Date(b) - new Date(a) : new Date(a) - new Date(b)
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading appointments...</div>
      </div>
    );
  }

  const needsReviewCount = appointments.filter((apt) => REVIEW_QUEUE_STATUSES.includes(apt.status)).length;
  const reviewedCount = appointments.filter((apt) => apt.status === 'reviewed').length;
  const cancelledCount = appointments.filter((apt) => apt.status === 'cancelled').length;
  const totalCount = appointments.length;

  const pageTitle = filter === 'needs_review'
    ? 'Review Queue'
    : filter === 'reviewed'
      ? 'Reviewed Appointments'
      : filter === 'cancelled'
        ? 'Cancelled Appointments'
        : 'My Appointments';

  const pageSubtitle = filter === 'needs_review'
    ? 'Focus on patients awaiting your review'
    : 'Manage your patient appointments and prescriptions';

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          {pageTitle}
        </h1>
        <p className="text-gray-600">{pageSubtitle}</p>
      </div>

      {/* Emergency Alert Section */}
      {criticalAppointments.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-sm font-semibold text-red-700">Critical</span>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                {criticalAppointments.length} Critical Patient{criticalAppointments.length > 1 ? 's' : ''} Need Immediate Attention
              </h3>
              <div className="mt-2 text-sm text-red-700">
                {criticalAppointments.map(apt => (
                  <div key={apt._id}>
                    - {apt.patientId?.userId?.firstName} {apt.patientId?.userId?.lastName} - Lab results indicate urgent care needed
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filter Section */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <input
              type="text"
              placeholder="Search by patient name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-2">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition ${filter === key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg border border-gray-200 bg-white px-4 py-3">
            <p className="text-xs text-gray-500">Total</p>
            <p className="text-lg font-semibold text-gray-900">{totalCount}</p>
          </div>
          <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3">
            <p className="text-xs text-orange-700">Needs Review</p>
            <p className="text-lg font-semibold text-orange-800">{needsReviewCount}</p>
          </div>
          <div className="rounded-lg border border-purple-200 bg-purple-50 px-4 py-3">
            <p className="text-xs text-purple-700">Reviewed</p>
            <p className="text-lg font-semibold text-purple-800">{reviewedCount}</p>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
            <p className="text-xs text-red-700">Cancelled</p>
            <p className="text-lg font-semibold text-red-800">{cancelledCount}</p>
          </div>
        </div>
      </div>

      {/* Appointments List */}
      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        {filteredAppointments.length > 0 ? (
          <div className="divide-y divide-gray-200">
            {sortedDateKeys.map((dateKey) => (
              <div key={dateKey} className="bg-white">
                <div className="sticky top-0 z-10 bg-indigo-50 border-y border-indigo-100 px-4 py-3 sm:px-6">
                  <h3 className="text-sm md:text-base font-semibold text-indigo-900">
                    {new Date(dateKey).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })} ({groupedAppointments[dateKey].length} booked patient{groupedAppointments[dateKey].length > 1 ? 's' : ''})
                  </h3>
                </div>
                {groupedAppointments[dateKey].map((appointment) => {
                  const healthStatus = getHealthStatus(appointment.patientId?._id);
                  const patientAge = appointment.patientId?.userId?.dateOfBirth
                    ? new Date().getFullYear() - new Date(appointment.patientId.userId.dateOfBirth).getFullYear()
                    : 'N/A';

                  return (
                    <div key={appointment._id} className="hover:bg-gray-50 transition">
                      {/* Card Header */}
                      <div className="px-4 py-4 sm:px-6">
                        <div className="flex items-start justify-between mb-4">
                          {/* Patient Info */}
                          <div className="flex items-start flex-1">
                            <div className="flex-shrink-0 h-12 w-12">
                              <div className="h-12 w-12 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-lg">
                                {appointment.patientId?.userId?.firstName?.charAt(0)}
                                {appointment.patientId?.userId?.lastName?.charAt(0)}
                              </div>
                            </div>
                            <div className="ml-4 flex-1">
                              <h3 className="text-lg font-semibold text-gray-900">
                                {appointment.patientId?.userId?.firstName} {appointment.patientId?.userId?.lastName}
                              </h3>
                              <div className="mt-1 flex items-center space-x-4 text-sm text-gray-600">
                                <span>Age: {patientAge}</span>
                                <span>Gender: {appointment.patientId?.userId?.gender || 'N/A'}</span>
                                <span>Phone: {appointment.patientId?.userId?.phone || 'N/A'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Health Status Indicator */}
                          <div className="ml-4 text-right">
                            <div className="text-sm font-medium">
                              {healthStatus.status === 'critical' && (
                                <span className="text-red-600">Critical</span>
                              )}
                              {healthStatus.status === 'warning' && (
                                <span className="text-yellow-600">Warning</span>
                              )}
                              {healthStatus.status === 'normal' && (
                                <span className="text-green-600">Normal</span>
                              )}
                              {healthStatus.status === 'unknown' && (
                                <span className="text-gray-600">No Lab Data</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Appointment Details Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 bg-gray-50 -mx-4 -mb-4 px-4 py-4">
                          <div>
                            <p className="text-xs text-gray-600 font-medium">Date & Time</p>
                            <p className="text-sm font-semibold text-gray-900">
                              {new Date(appointment.appointmentDate).toLocaleDateString()}
                            </p>
                            <p className="text-sm text-gray-700">
                              {new Date(appointment.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600 font-medium">Reason for Visit</p>
                            <p className="text-sm font-semibold text-gray-900">{appointment.reason || 'Regular Checkup'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-600 font-medium">Status</p>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${appointment.status === 'reviewed' ? 'bg-purple-100 text-purple-800' :
                                appointment.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                  appointment.status === 'completed' ? 'bg-gray-100 text-gray-800' :
                                    appointment.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                                      appointment.status === 'no-show' ? 'bg-gray-200 text-gray-700' :
                                        'bg-gray-100 text-gray-800'
                              }`}>
                              {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                            </span>
                          </div>
                          {/* action buttons removed - doctors don't manually start/finish/reject appointments */}
                          <div className="flex justify-end">
                            <button
                              onClick={() => setExpandedAppointment(expandedAppointment === appointment._id ? null : appointment._id)}
                              className="text-indigo-600 hover:text-indigo-900 font-medium text-sm"
                            >
                              {expandedAppointment === appointment._id ? 'Hide' : 'View'} Details
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Expanded Details Section */}
                      {expandedAppointment === appointment._id && (
                        <div className="bg-gray-50 px-4 py-6 sm:px-6 border-t border-gray-200 space-y-6">

                          {/* Quick Actions */}
                          <div className="flex flex-wrap gap-2">
                            {appointment.status === 'pending' && (
                              <button
                                onClick={() => markAsReviewed(appointment._id)}
                                className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-700 transition"
                              >
                                Mark as Reviewed
                              </button>
                            )}
                            <button
                              onClick={() => navigate(`/doctor/patients-medical-records/${appointment.patientId?._id}`)}
                              className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 transition"
                            >
                              View Medical Records
                            </button>
                            <button
                              onClick={() => navigate(`/doctor/patients-medical-records/${appointment.patientId?._id}?add=1`)}
                              className="px-4 py-2 bg-cyan-600 text-white rounded-lg text-sm font-medium hover:bg-cyan-700 transition"
                            >
                              Add Medical Record
                            </button>
                            <button
                              onClick={() => navigate(`/doctor/prescriptions/${appointment.patientId?._id}`)}
                              className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition"
                            >
                              Add Prescription
                            </button>
                          </div>

                          {/* Health Summary */}
                          {healthStatus.latest && (
                            <div className={`rounded-lg p-4 ${healthStatus.status === 'critical' ? 'bg-red-50 border border-red-200' :
                                healthStatus.status === 'warning' ? 'bg-yellow-50 border border-yellow-200' :
                                  'bg-green-50 border border-green-200'
                              }`}>
                              <h4 className="text-sm font-semibold text-gray-900 mb-3">Latest Health Summary</h4>
                              <div className="space-y-3 text-sm">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {(healthStatus.latest.fastingPlasmaGlucose || healthStatus.latest.fastingPlasmaGlucose === 0) && (
                                    <div>
                                      <p className="text-gray-600">Fasting (Before Eating)</p>
                                      <p className="font-semibold text-gray-900">{healthStatus.latest.fastingPlasmaGlucose} mg/dL</p>
                                    </div>
                                  )}
                                  {(healthStatus.latest.postprandialGlucose || healthStatus.latest.postprandialGlucose === 0) && (
                                    <div>
                                      <p className="text-gray-600">Postprandial (After Eating)</p>
                                      <p className="font-semibold text-gray-900">{healthStatus.latest.postprandialGlucose} mg/dL</p>
                                    </div>
                                  )}
                                  {(healthStatus.latest.randomBloodGlucose || healthStatus.latest.randomBloodGlucose === 0) && (
                                    <div>
                                      <p className="text-gray-600">Random Blood Glucose</p>
                                      <p className="font-semibold text-gray-900">{healthStatus.latest.randomBloodGlucose} mg/dL</p>
                                    </div>
                                  )}
                                  {(healthStatus.latest.hba1c || healthStatus.latest.hba1c === 0) && (
                                    <div>
                                      <p className="text-gray-600">HbA1c</p>
                                      <p className="font-semibold text-gray-900">{healthStatus.latest.hba1c}%</p>
                                    </div>
                                  )}
                                  {(healthStatus.latest.serumInsulin || healthStatus.latest.serumInsulin === 0) && (
                                    <div>
                                      <p className="text-gray-600">Serum Insulin</p>
                                      <p className="font-semibold text-gray-900">{healthStatus.latest.serumInsulin} uIU/mL</p>
                                    </div>
                                  )}
                                  {(healthStatus.latest.ogttResult || healthStatus.latest.ogttResult === 0) && (
                                    <div>
                                      <p className="text-gray-600">OGTT Result</p>
                                      <p className="font-semibold text-gray-900">{healthStatus.latest.ogttResult} mg/dL</p>
                                    </div>
                                  )}
                                </div>
                                {healthStatus.latest.symptoms && (
                                  <div>
                                    <p className="text-gray-600">Symptoms</p>
                                    <p className="font-semibold text-gray-900 text-xs">{healthStatus.latest.symptoms}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Doctor Notes Section */}
                          <div className="bg-white rounded-lg p-4 border border-gray-200">
                            <div className="flex justify-between items-center mb-3">
                              <h4 className="text-sm font-semibold text-gray-900">Doctor Notes</h4>
                              <button
                                onClick={() => setShowNotesForm(showNotesForm === appointment._id ? null : appointment._id)}
                                className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                              >
                                {showNotesForm === appointment._id ? 'Cancel' : 'Edit'}
                              </button>
                            </div>

                            {showNotesForm === appointment._id ? (
                              <div className="space-y-2">
                                <textarea
                                  value={doctorNotes[appointment._id] || ''}
                                  onChange={(e) => setDoctorNotes({ ...doctorNotes, [appointment._id]: e.target.value })}
                                  placeholder="Add temporary notes, case summary, or follow-up reminders..."
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                  rows="3"
                                />
                                <button
                                  onClick={() => saveAppointmentNotes(appointment._id, doctorNotes[appointment._id] || '')}
                                  className="w-full bg-indigo-600 text-white px-3 py-2 rounded-md text-sm font-medium hover:bg-indigo-700"
                                >
                                  Save Notes
                                </button>
                              </div>
                            ) : (
                              <p className="text-sm text-gray-700 italic">
                                {doctorNotes[appointment._id] || 'No notes added yet. Click Edit to add notes.'}
                              </p>
                            )}
                          </div>

                          {/* Medical Records */}
                          <div className="bg-white rounded-lg p-4 border border-blue-200">
                            <h4 className="text-sm font-semibold text-gray-900 mb-3">Medical Records</h4>
                            {medicalRecords[appointment.patientId?._id]?.length > 0 ? (
                              <div className="space-y-2 max-h-64 overflow-y-auto">
                                {medicalRecords[appointment.patientId?._id].map((record, idx) => (
                                  <div key={idx} className="bg-blue-50 rounded p-3 border border-blue-100">
                                    <div className="flex justify-between items-start mb-2">
                                      <p className="text-sm font-medium text-gray-900">{new Date(record.visitDate || record.createdAt).toLocaleDateString()}</p>
                                      <p className="text-xs text-gray-600">Diagnosis: {record.diagnosis}</p>
                                    </div>
                                    <p className="text-sm text-gray-700">{record.chiefComplaint || record.notes || 'No notes provided'}</p>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-gray-600 italic">No medical records available</p>
                            )}
                          </div>

                          {/* Prescriptions */}
                          <div className="bg-white rounded-lg p-4 border border-green-200">
                            <h4 className="text-sm font-semibold text-gray-900 mb-3">Prescriptions</h4>
                            {prescriptions[appointment._id]?.length > 0 ? (
                              <div className="space-y-2 max-h-64 overflow-y-auto mb-3">
                                {prescriptions[appointment._id].map((prescription, idx) => (
                                  <div key={idx} className="bg-green-50 rounded p-3 border border-green-100">
                                    {prescription.medicines?.map((med, medIdx) => (
                                      <div key={medIdx} className="text-xs text-gray-700">
                                        <div><strong>Medicine:</strong> {med.name}</div>
                                        <div><strong>Dosage:</strong> {med.dosage}</div>
                                        <div><strong>Duration:</strong> {med.duration}</div>
                                      </div>
                                    ))}
                                    {prescription.notes && <div className="text-xs text-gray-700 mt-2"><strong>Notes:</strong> {prescription.notes}</div>}
                                    <p className="text-xs text-gray-500 mt-2">
                                      Created: {new Date(prescription.createdAt).toLocaleDateString()}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-gray-600 italic mb-3">No prescriptions yet</p>
                            )}

                            {/* Add Prescription */}
                            {appointment.status === 'pending' && (
                              <>
                                <button
                                  onClick={() => setShowPrescriptionForm(showPrescriptionForm === appointment._id ? null : appointment._id)}
                                  className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                                >
                                  {showPrescriptionForm === appointment._id ? 'Cancel' : 'Quick Add Prescription'}
                                </button>

                                {showPrescriptionForm === appointment._id && (
                                  <div className="mt-3 bg-indigo-50 border border-indigo-200 rounded p-4 space-y-3">
                                    <input
                                      type="text"
                                      placeholder="Medicine name"
                                      value={prescriptionForm.medication}
                                      onChange={(e) => setPrescriptionForm({ ...prescriptionForm, medication: e.target.value })}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Dosage (e.g., 500mg twice daily)"
                                      value={prescriptionForm.dosage}
                                      onChange={(e) => setPrescriptionForm({ ...prescriptionForm, dosage: e.target.value })}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Duration (e.g., 7 days)"
                                      value={prescriptionForm.duration}
                                      onChange={(e) => setPrescriptionForm({ ...prescriptionForm, duration: e.target.value })}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <textarea
                                      placeholder="Special instructions (optional)"
                                      value={prescriptionForm.notes}
                                      onChange={(e) => setPrescriptionForm({ ...prescriptionForm, notes: e.target.value })}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                      rows="2"
                                    />
                                    <button
                                      onClick={() => addPrescription(appointment._id)}
                                      className="w-full bg-green-600 text-white px-3 py-2 rounded-md text-sm font-medium hover:bg-green-700"
                                    >
                                      Save Prescription
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          {/* status update block removed - appointment status is not manually controlled by doctor */}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="px-4 py-12 text-center">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No appointments found</h3>
            <p className="text-gray-600 mb-4">
              {searchTerm ? 'Try adjusting your search criteria' : 'Appointments will appear once patients book'}
            </p>
            <p className="text-sm text-gray-500">Tip: Upcoming appointments will show here in real-time</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorAppointments;

