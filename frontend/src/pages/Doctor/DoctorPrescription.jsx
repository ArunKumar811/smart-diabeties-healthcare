import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const DoctorPrescription = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [groupedPatients, setGroupedPatients] = useState({});
  const [dates, setDates] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [patient, setPatient] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [medicines, setMedicines] = useState([{ name: '', dosage: '', duration: '', instructions: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [appointmentTimers, setAppointmentTimers] = useState({});
  const [prescriptionAccess, setPrescriptionAccess] = useState({});
  const [doctorSealDataUrl, setDoctorSealDataUrl] = useState(null);
  const [patientImageDataUrl, setPatientImageDataUrl] = useState(null);
  const [expandedPatient, setExpandedPatient] = useState(null);

  // helper to download pdf for pharmacy verification or doctor records
  const downloadPrescriptionPdf = async (prescriptionId) => {
    try {
      const resp = await api.get(`/doctor/prescriptions/${prescriptionId}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `prescription_${prescriptionId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('PDF download failed', err);
      toast.error('Failed to download prescription PDF');
    }
  };

  useEffect(() => {
    if (patientId) {
      fetchPatient();
    } else {
      fetchPatients();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  // Check prescription access status on mount
  useEffect(() => {
    checkPrescriptionAccess();
    // Update every minute to check if appointment time has arrived
    const interval = setInterval(checkPrescriptionAccess, 60000);
    return () => clearInterval(interval);
  }, []);

  // ✅ Check prescription access for each appointment
  const checkPrescriptionAccess = async () => {
    try {
      const response = await api.get('/doctor/prescription-access-status');
      setPrescriptionAccess(response.data);
    } catch (error) {
      console.error('Failed to check prescription access', error);
    }
  };

  // ✅ Calculate countdown timer for each appointment
  const calculateCountdown = (appointmentDateTime) => {
    if (!appointmentDateTime) return null;

    const now = new Date();
    const appointment = new Date(appointmentDateTime);
    const diff = appointment - now;

    if (diff <= 0) return null; // Appointment time has passed

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    return `${hours}h ${minutes}m ${seconds}s`;
  };

  // ✅ Update timer display every second
  useEffect(() => {
    const timerInterval = setInterval(() => {
      const newTimers = {};
      patients.forEach(pat => {
        if (pat.appointmentDate) {
          newTimers[pat._id] = calculateCountdown(pat.appointmentDate);
        }
      });
      setAppointmentTimers(newTimers);
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [patients]);

  const fetchPatient = async () => {
    try {
      const response = await api.get(`/doctor/patient/${patientId}`);
      setPatient(response.data);

      const recordResponse = await api.get(`/doctor/patients/${patientId}/records`);
      setPatientRecords(recordResponse.data?.medicalRecords || []);
      setPrescriptions(recordResponse.data?.prescriptions || []);

      // Fetch appointments for this patient to get the appointmentId for status update
      try {
        const appointmentsResponse = await api.get('/doctor/appointments');
        const patientAppointment = appointmentsResponse.data?.find(a =>
          a && a.patientId?._id === patientId
        );
        if (patientAppointment) {
          setPatient(prev => ({
            ...prev,
            appointmentId: patientAppointment._id
          }));
        }
      } catch (error) {
        console.warn('Could not fetch appointment ID:', error);
      }
    } catch (error) {
      toast.error('Failed to fetch patient details');
    } finally {
      // no-op
    }
  };

  const fetchPatients = async () => {
    try {
      // Build an operational window so doctors can see previous and upcoming records.
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const start = new Date(today);
      start.setDate(start.getDate() - 14);
      const end = new Date(today);
      end.setDate(end.getDate() + 7);

      const statusAllowList = new Set(['pending', 'reviewed', 'completed']);

      const appointmentsResponse = await api.get('/doctor/appointments');
      let appointmentsList = (appointmentsResponse.data || []).filter(a => {
        if (!a || !a.patientId || !statusAllowList.has(a.status)) return false;
        const appointmentDate = new Date(a.appointmentDate);
        return appointmentDate >= start && appointmentDate <= end;
      });
      appointmentsList.sort((a, b) => new Date(b.appointmentDate) - new Date(a.appointmentDate));

      // Group patients by appointment date (YYYY-MM-DD)
      const grouped = {};
      appointmentsList.forEach(appointment => {
        if (!appointment.patientId) return;
        const dateKey = new Date(appointment.appointmentDate).toISOString().slice(0, 10);
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push({
          ...appointment.patientId,
          appointmentId: appointment._id,
          appointmentDate: appointment.appointmentDate,
          reason: appointment.reason,
          appointmentStatus: appointment.status
        });
      });

      const sortedDates = Object.keys(grouped)
        .sort((a, b) => new Date(b) - new Date(a));
      setGroupedPatients(grouped);
      setDates(sortedDates);
      setSelectedDate(sortedDates[0] || null);
      // keep a flat list for other logic
      const flat = [];
      sortedDates.forEach(d => grouped[d]?.forEach(p => flat.push(p)));
      setPatients(flat);
    } catch (error) {
      console.error('Failed to fetch patients', error);
      toast.error('Failed to fetch patients');
    } finally {
      // no-op
    }
  };

  const addMedicine = () => {
    setMedicines([...medicines, { name: '', dosage: '', duration: '', instructions: '' }]);
  };

  const removeMedicine = (index) => {
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const updateMedicine = (index, field, value) => {
    const updatedMedicines = medicines.map((medicine, i) =>
      i === index ? { ...medicine, [field]: value } : medicine
    );
    setMedicines(updatedMedicines);
  };

  const fileToDataUrl = (file) => new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      await api.post('/doctor/prescriptions', {
        patientId,
        appointmentId: patient?.appointmentId,
        medicines: medicines.filter(med => med.name.trim() !== ''),
        diagnosis,
        notes: prescriptionNotes,
        doctorSealImage: doctorSealDataUrl,
        patientImage: patientImageDataUrl
      });

      // Update appointment status to "reviewed" after prescription is created
      try {
        await api.patch(`/doctor/appointments/${patient?.appointmentId}/status`, {
          status: 'reviewed'
        });
      } catch (error) {
        console.warn('Could not update appointment status:', error);
      }

      toast.success('Prescription created successfully and sent to patient!');
      setMedicines([{ name: '', dosage: '', duration: '', instructions: '' }]);
      setDiagnosis('');
      setPrescriptionNotes('');
      setDoctorSealDataUrl(null);
      setPatientImageDataUrl(null);
      fetchPatient();
      // Refresh appointments list after prescription
      setTimeout(() => fetchPatients(), 1000);
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Failed to create prescription';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  // Get health status from lab results
  const getHealthStatus = () => {
    if (!patientRecords || patientRecords.length === 0) return { status: 'unknown', critical: false };

    const latest = patientRecords[0];
    const glucoseMonitoring = latest?.glucoseMonitoring || {};
    const sugarLevel = latest?.vitalSigns?.glucose ?? glucoseMonitoring?.randomBloodGlucose;
    const bpRaw = latest?.vitalSigns?.bloodPressure;
    const systolic = typeof bpRaw === 'string' ? Number(String(bpRaw).split('/')[0]) : undefined;
    const temperature = latest?.vitalSigns?.temperature;
    const isCritical = (sugarLevel && sugarLevel > 300) || (systolic && systolic > 180) || (temperature && temperature > 39);
    const isWarning = (sugarLevel && sugarLevel > 200) || (systolic && systolic > 140) || (temperature && temperature > 38);

    return {
      status: isCritical ? 'critical' : isWarning ? 'warning' : 'normal',
      critical: isCritical,
      latest: {
        sugarLevel,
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

  // Prepare grouped + filtered view
  const filteredGrouped = {};
  dates.forEach((d) => {
    filteredGrouped[d] = (groupedPatients[d] || []).filter(pat => {
      const fullName = `${pat.userId?.firstName} ${pat.userId?.lastName}`.toLowerCase();
      return fullName.includes(searchTerm.toLowerCase());
    });
  });

  const patientsForSelectedDate = selectedDate ? (filteredGrouped[selectedDate] || []) : [];

  return (
    <div className="space-y-4 pb-12">
      {/* Compact Header Section */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg shadow-md p-4 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold mb-1">
              📝 Manage Prescriptions
            </h1>
            <p className="text-blue-100 text-sm">
              {patientId
                ? `Prescribing: ${patient?.userId?.firstName} ${patient?.userId?.lastName}`
                : 'Select a patient to prescribe'}
            </p>
          </div>
          <div className="text-4xl opacity-20">📋</div>
        </div>

        {!patientId && dates.length > 0 && (
          <div className="flex gap-2 mt-3">
            <div className="bg-white bg-opacity-20 rounded-lg p-2 flex-1">
              <p className="text-blue-100 text-xs">Total Patients</p>
              <p className="text-2xl font-bold">{patients.length}</p>
            </div>
            <div className="bg-white bg-opacity-20 rounded-lg p-2 flex-1">
              <p className="text-blue-100 text-xs">Dates</p>
              <p className="text-2xl font-bold">{dates.length}</p>
            </div>
          </div>
        )}
      </div>

      {/* If no patientId, show patient selection */}
      {!patientId && (
        <>
          {/* Search Bar */}
          <div className="bg-white rounded-xl shadow-md p-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              🔍 Search Patient by Name
            </label>
            <input
              type="text"
              placeholder="Enter patient name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition"
            />
          </div>

          {dates.length > 0 ? (
            <>
              {/* Compact Date Tabs */}
              <div className="bg-white rounded-xl shadow-md p-4">
                <h2 className="text-base font-bold text-gray-900 mb-3">📅 Appointments</h2>
                <div className="flex gap-2">
                  {dates.map((d) => {
                    const count = (groupedPatients[d] || []).length;
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const todayStr = today.toISOString().slice(0, 10);
                    const dateObj = new Date(d);
                    const tomorrow = new Date(today);
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    const tomorrowStr = tomorrow.toISOString().slice(0, 10);
                    const isToday = d === todayStr;
                    const isTomorrow = d === tomorrowStr;
                    const formatted = isToday ? 'Today' : (isTomorrow ? 'Tomorrow' : dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
                    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                    const isSelected = selectedDate === d;

                    return (
                      <button
                        key={d}
                        onClick={() => setSelectedDate(d)}
                        className={`flex-1 px-3 py-2 rounded-lg border-2 transition text-sm font-semibold ${isSelected
                            ? 'bg-blue-600 text-white border-blue-700 shadow-md'
                            : 'bg-white text-gray-800 border-gray-300 hover:border-blue-400'
                          }`}
                      >
                        <div className="font-bold">{formatted}</div>
                        <div className="text-xs opacity-80">{dayName}</div>
                        <div className="text-xs opacity-75">{count} patient{count !== 1 ? 's' : ''}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Patients List for selected date */}
              <div className="space-y-2">
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  👥 Pending Patients
                </h2>
                {patientsForSelectedDate.length > 0 ? (
                  <div className="space-y-2">
                    {patientsForSelectedDate.map((pat) => {
                      const patAge = pat.userId?.dateOfBirth
                        ? new Date().getFullYear() - new Date(pat.userId.dateOfBirth).getFullYear()
                        : 'N/A';

                      const appointmentTime = new Date(pat.appointmentDate);
                      const now = new Date();
                      const canAddPrescription = (prescriptionAccess?.canAccess) || (now >= appointmentTime);
                      const countdown = appointmentTimers[pat._id];
                      const isExpanded = expandedPatient === pat._id;

                      return (
                        <div
                          key={pat._id}
                          className={`bg-white rounded-lg shadow-md overflow-hidden transition border-l-4 ${canAddPrescription ? 'border-l-green-500' : 'border-l-yellow-500'
                            }`}
                        >
                          {/* Collapsed View - Patient Info */}
                          <div
                            onClick={() => setExpandedPatient(isExpanded ? null : pat._id)}
                            className="px-4 py-3 cursor-pointer hover:bg-gray-50 transition"
                          >
                            <div className="flex items-center gap-3 justify-between">
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                {/* Avatar */}
                                <div className="h-10 w-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                  {pat.userId?.firstName?.charAt(0) || 'P'}{pat.userId?.lastName?.charAt(0) || ''}
                                </div>

                                {/* Patient Info */}
                                <div className="min-w-0">
                                  <h3 className="text-sm font-bold text-gray-900 truncate">
                                    {pat.userId?.firstName} {pat.userId?.lastName}
                                  </h3>
                                  <p className="text-xs text-gray-600">{new Date(pat.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {pat.reason?.split(' ').slice(0, 2).join(' ') || 'N/A'}</p>
                                </div>
                              </div>

                              {/* Status Badge */}
                              <div className={`px-2 py-1 rounded text-xs font-bold flex-shrink-0 ${canAddPrescription
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-yellow-100 text-yellow-800'
                                }`}>
                                {canAddPrescription ? '✅ Ready' : '⏰ Wait'}
                              </div>

                              {/* Expand Icon */}
                              <div className="text-xl ml-2 flex-shrink-0">
                                {isExpanded ? '▼' : '▶'}
                              </div>
                            </div>
                          </div>

                          {/* Expanded View - Full Details */}
                          {isExpanded && (
                            <div className={`px-4 py-3 border-t-2 border-gray-200 ${canAddPrescription
                                ? 'bg-green-50'
                                : 'bg-yellow-50'
                              }`}>
                              <div className="grid grid-cols-2 gap-3 mb-3">
                                <div>
                                  <p className="text-xs text-gray-600 font-semibold uppercase">Age</p>
                                  <p className="text-sm font-bold text-gray-900">{patAge} yrs</p>
                                </div>
                                <div>
                                  <p className="text-xs text-gray-600 font-semibold uppercase">Blood Group</p>
                                  <p className="text-sm font-bold text-gray-900">{pat.bloodGroup || 'N/A'}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-gray-600 font-semibold uppercase">Phone</p>
                                  <p className="text-sm font-bold text-gray-900">{pat.userId?.phone || 'N/A'}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-gray-600 font-semibold uppercase">Status</p>
                                  <p className="text-sm font-bold text-blue-800">Status: {pat.appointmentStatus === 'pending' ? 'Pending' : pat.appointmentStatus}</p>
                                </div>
                              </div>

                              {countdown && !canAddPrescription && (
                                <div className="p-2 bg-yellow-100 border border-yellow-300 rounded-lg text-center mb-3">
                                  <p className="text-xs text-yellow-800 font-bold">⏰ {countdown}</p>
                                </div>
                              )}

                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => canAddPrescription && navigate(`/doctor/prescriptions/${pat._id}`)}
                                  disabled={!canAddPrescription}
                                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition ${canAddPrescription
                                      ? 'bg-green-600 text-white hover:bg-green-700'
                                      : 'bg-gray-300 text-gray-600 cursor-not-allowed'
                                    }`}
                                >
                                  ✍️ Prescribe
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/doctor/patients-medical-records/${pat._id}`)}
                                  className="flex-1 py-2 px-3 rounded-lg text-xs font-bold border-2 border-blue-600 bg-white text-blue-600 hover:bg-blue-50 transition"
                                >
                                  📊 Records
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(`/doctor/patients-medical-records/${pat._id}`)}
                                  className="flex-1 py-2 px-3 rounded-lg text-xs font-bold border-2 border-gray-600 bg-white text-gray-600 hover:bg-gray-50 transition"
                                >
                                  📜 View History
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : searchTerm ? (
                  <div className="text-center py-8 bg-gray-50 rounded-xl">
                    <div className="text-3xl mb-2">🔍</div>
                    <p className="text-gray-500 text-sm font-semibold">No patients match your search</p>
                  </div>
                ) : (
                  <div className="text-center py-8 bg-gray-50 rounded-xl">
                    <div className="text-3xl mb-2">👥</div>
                    <p className="text-gray-500 text-sm font-semibold">No patients pending</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-center py-12 bg-gradient-to-b from-gray-50 to-white rounded-xl border-2 border-dashed border-gray-300 shadow-md">
              <div className="text-4xl mb-2">📅</div>
              <p className="text-gray-500 text-lg font-bold">No Appointments</p>
              <p className="text-gray-400 text-sm mt-1">No appointments pending for today or tomorrow</p>
            </div>
          )}
        </>
      )}

      {/* If patientId selected, show prescription management */}
      {patientId && patient && (
        <>
          {/* Compact Patient Summary Card */}
          <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg shadow-md border-2 border-indigo-200 p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-12 w-12 rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                {patient.userId?.firstName?.charAt(0) || 'P'}{patient.userId?.lastName?.charAt(0) || ''}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-lg font-bold text-gray-900">
                    {patient.userId?.firstName} {patient.userId?.lastName}
                  </h2>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-bold rounded-full">
                    📅 BOOKED
                  </span>
                </div>
                <p className="text-xs text-gray-600">ID: {patient._id?.slice(-6) || 'N/A'}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
              <div className="bg-white rounded p-2 shadow-sm">
                <p className="text-xs text-gray-600 font-semibold">Phone</p>
                <p className="text-xs font-bold text-gray-900 mt-0.5">{patient.userId?.phone?.slice(-4) || 'N/A'}</p>
              </div>
              <div className="bg-white rounded p-2 shadow-sm">
                <p className="text-xs text-gray-600 font-semibold">Age</p>
                <p className="text-xs font-bold text-gray-900 mt-0.5">
                  {patient.userId?.dateOfBirth
                    ? new Date().getFullYear() - new Date(patient.userId.dateOfBirth).getFullYear()
                    : 'N/A'}
                </p>
              </div>
              <div className="bg-white rounded p-2 shadow-sm">
                <p className="text-xs text-gray-600 font-semibold">Blood</p>
                <p className="text-xs font-bold text-red-600 mt-0.5">{patient.bloodGroup || 'N/A'}</p>
              </div>
              <div className="bg-white rounded p-2 shadow-sm">
                <p className="text-xs text-gray-600 font-semibold">Allergies</p>
                <p className="text-xs font-bold text-orange-600 mt-0.5">{patient.allergies ? '⚠️ Yes' : '✅ No'}</p>
              </div>
              <div className="bg-white rounded p-2 shadow-sm">
                <p className="text-xs text-gray-600 font-semibold">Prev Rx</p>
                <p className="text-xs font-bold text-blue-600 mt-0.5">{prescriptions.length}</p>
              </div>
            </div>
          </div>

          {/* Health Status Alert */}
          {getHealthStatus().critical && (
            <div className="bg-gradient-to-r from-red-50 to-red-100 border-l-4 border-red-600 p-6 rounded-xl shadow-md">
              <div className="flex items-start gap-3">
                <span className="text-3xl mt-1">🔴</span>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-red-900">Critical Lab Results Alert</h3>
                  <p className="text-red-800 mt-1">Patient requires immediate medical attention. Review lab values before prescribing.</p>
                  <div className="mt-3 text-sm text-red-700 space-y-1 bg-white bg-opacity-50 p-3 rounded">
                    {getHealthStatus().latest.sugarLevel && <p>🩸 Sugar Level: {getHealthStatus().latest.sugarLevel} mg/dL (CRITICAL)</p>}
                    {getHealthStatus().latest.temperature && <p>🌡️ Temperature: {getHealthStatus().latest.temperature}°C (CRITICAL)</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {getHealthStatus().status === 'warning' && !getHealthStatus().critical && (
            <div className="bg-gradient-to-r from-yellow-50 to-orange-100 border-l-4 border-yellow-600 p-6 rounded-xl shadow-md">
              <div className="flex items-start gap-3">
                <span className="text-3xl mt-1">🟡</span>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-yellow-900">Warning: Abnormal Lab Results</h3>
                  <p className="text-yellow-800 mt-1">Some lab values are above normal range. Consider before prescribing.</p>
                </div>
              </div>
            </div>
          )}

          {/* Latest Lab Results */}
          {getHealthStatus().latest && getHealthStatus().status !== 'unknown' && (
            <div className={`rounded-xl p-6 shadow-md border-l-4 ${getHealthStatus().status === 'critical' ? 'bg-red-50 border-l-red-600' :
                getHealthStatus().status === 'warning' ? 'bg-yellow-50 border-l-yellow-600' :
                  'bg-green-50 border-l-green-600'
              }`}>
              <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                📊 Latest Lab Results
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {(getHealthStatus().latest.fastingPlasmaGlucose || getHealthStatus().latest.fastingPlasmaGlucose === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Fasting (Before Eating)</p>
                    <p className="text-xl font-bold text-gray-900">{getHealthStatus().latest.fastingPlasmaGlucose}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {(getHealthStatus().latest.postprandialGlucose || getHealthStatus().latest.postprandialGlucose === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Postprandial (After Eating)</p>
                    <p className="text-xl font-bold text-gray-900">{getHealthStatus().latest.postprandialGlucose}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {(getHealthStatus().latest.randomBloodGlucose || getHealthStatus().latest.randomBloodGlucose === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Random Blood Glucose</p>
                    <p className="text-xl font-bold text-gray-900">{getHealthStatus().latest.randomBloodGlucose}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {(getHealthStatus().latest.hba1c || getHealthStatus().latest.hba1c === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">HbA1c</p>
                    <p className="text-xl font-bold text-gray-900">{getHealthStatus().latest.hba1c}</p>
                    <p className="text-xs text-gray-600 mt-1">%</p>
                  </div>
                )}
                {(getHealthStatus().latest.serumInsulin || getHealthStatus().latest.serumInsulin === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Serum Insulin</p>
                    <p className="text-xl font-bold text-gray-900">{getHealthStatus().latest.serumInsulin}</p>
                    <p className="text-xs text-gray-600 mt-1">uIU/mL</p>
                  </div>
                )}
                {(getHealthStatus().latest.ogttResult || getHealthStatus().latest.ogttResult === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">OGTT Result</p>
                    <p className="text-xl font-bold text-gray-900">{getHealthStatus().latest.ogttResult}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {getHealthStatus().latest.symptoms && (
                  <div className="bg-white p-4 rounded-lg shadow-sm md:col-span-3">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Symptoms</p>
                    <p className="text-sm font-bold text-gray-900">{getHealthStatus().latest.symptoms}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quick Links */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate(`/doctor/patients-medical-records/${patientId}`)}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-xs font-bold hover:from-purple-700 hover:to-pink-700 transition shadow-md"
            >
              📋 Medical Records
            </button>
            <button
              onClick={() => navigate('/doctor/appointments')}
              className="px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg text-xs font-bold hover:from-gray-700 hover:to-gray-800 transition shadow-md"
            >
              ← Back
            </button>
          </div>

          {/* Prescription History */}
          {prescriptions.length > 0 && (
            <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
              <div className="px-6 py-5 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-200">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  📜 Recent Prescriptions
                </h3>
                <p className="text-sm text-gray-600 mt-1">{prescriptions.length} previous prescription(s)</p>
              </div>
              <div className="space-y-4 p-6 max-h-96 overflow-y-auto">
                {prescriptions.map((prescription) => (
                  <div key={prescription._id} className="border-l-4 border-emerald-500 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-lg p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                      <h4 className="text-sm font-bold text-gray-900">
                        📅 {new Date(prescription.createdAt).toLocaleDateString()} · {new Date(prescription.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </h4>
                      <span className="text-xs bg-emerald-200 text-emerald-800 px-2 py-1 rounded-full font-bold">
                        {prescription.medicines?.length || 0} medicines
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {prescription.medicines?.slice(0, 3).map((med, idx) => (
                        <span key={idx} className="text-xs bg-white text-gray-700 px-3 py-1 rounded-full border border-gray-200">
                          💊 {med.name}
                        </span>
                      ))}
                      {(prescription.medicines?.length || 0) > 3 && (
                        <span className="text-xs bg-white text-gray-700 px-3 py-1 rounded-full border border-gray-200">
                          +{(prescription.medicines?.length || 0) - 3} more
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex justify-end">
                      <button
                        onClick={() => downloadPrescriptionPdf(prescription._id)}
                        className="text-xs font-semibold text-emerald-700 border border-emerald-300 px-3 py-1 rounded-full hover:bg-emerald-100 transition"
                      >
                        Download PDF
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Create New Prescription Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Medicines Section */}
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    💊 Medications
                  </h3>
                  <button
                    type="button"
                    onClick={addMedicine}
                    className="inline-flex items-center px-3 py-1 border-2 border-white text-white text-xs font-bold rounded-lg hover:bg-white hover:text-blue-600 transition"
                  >
                    ➕ Add
                  </button>
                </div>
              </div>

              <div className="p-3 space-y-2">
                {medicines.length === 0 ? (
                  <div className="text-center py-4 text-gray-500">
                    <p className="text-sm">No medicines added</p>
                  </div>
                ) : (
                  medicines.map((medicine, index) => (
                    <div key={index} className="border-2 border-gray-200 rounded-lg p-3 bg-gray-50">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                          <span className="bg-blue-600 text-white h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold">
                            {index + 1}
                          </span>
                          Medicine
                        </h4>
                        {medicines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeMedicine(index)}
                            className="text-red-600 hover:text-red-800 text-xs font-bold"
                          >
                            ✕ Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1">
                            Medicine Name <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            className="w-full border-2 border-gray-300 rounded px-2 py-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm"
                            value={medicine.name}
                            onChange={(e) => updateMedicine(index, 'name', e.target.value)}
                            placeholder="e.g., Paracetamol"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1">
                            Dosage <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            className="w-full border-2 border-gray-300 rounded px-2 py-1.5 focus:ring-blue-500 focus:border-blue-500 text-sm"
                            value={medicine.dosage}
                            onChange={(e) => updateMedicine(index, 'dosage', e.target.value)}
                            placeholder="e.g., 500mg"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1">
                            Frequency <span className="text-red-600">*</span>
                          </label>
                          <select
                            required
                            className="w-full border-2 border-gray-300 rounded px-2 py-1.5 focus:ring-blue-500 text-sm"
                            value={medicine.frequency || ''}
                            onChange={(e) => updateMedicine(index, 'frequency', e.target.value)}
                          >
                            <option value="">Select</option>
                            <option value="Once daily">Once daily</option>
                            <option value="Twice daily">Twice daily</option>
                            <option value="Thrice daily">Thrice daily</option>
                            <option value="Every 6 hours">Every 6 hours</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1">
                            Duration <span className="text-red-600">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            className="w-full border-2 border-gray-300 rounded px-2 py-1.5 focus:ring-blue-500 text-sm"
                            value={medicine.duration}
                            onChange={(e) => updateMedicine(index, 'duration', e.target.value)}
                            placeholder="e.g., 7 days"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-xs font-bold text-gray-700 mb-1">
                            Instructions
                          </label>
                          <textarea
                            className="w-full border-2 border-gray-300 rounded px-2 py-1.5 focus:ring-blue-500 text-sm"
                            value={medicine.instructions}
                            onChange={(e) => updateMedicine(index, 'instructions', e.target.value)}
                            placeholder="e.g., After meals"
                            rows="2"
                          />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Prescription Notes */}
            <div className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-3">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  📝 Notes & Instructions
                </h3>
              </div>
              <div className="p-3 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Diagnosis
                  </label>
                  <textarea
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full border-2 border-gray-300 rounded px-2 py-1.5 text-sm"
                    placeholder="Enter patient's diagnosis..."
                    rows="1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Additional Notes
                  </label>
                  <textarea
                    value={prescriptionNotes}
                    onChange={(e) => setPrescriptionNotes(e.target.value)}
                    placeholder="e.g., Follow-up in 1 week"
                    className="w-full border-2 border-gray-300 rounded px-2 py-1.5 text-sm"
                    rows="2"
                  />
                </div>

                {/* Doctor Seal Upload */}
                <div className="bg-yellow-50 p-3 rounded-lg border-2 border-yellow-200">
                  <label className="block text-xs font-bold text-gray-800 mb-2 flex items-center gap-2">
                    🏥 Doctor Seal
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      const dataUrl = await fileToDataUrl(file);
                      setDoctorSealDataUrl(dataUrl);
                      toast.success('✓ Seal added');
                    }}
                    className="block w-full text-xs"
                  />
                  {doctorSealDataUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      <img src={doctorSealDataUrl} alt="Seal" className="h-12 w-12 object-cover rounded" />
                      <span className="text-green-600 font-bold text-xs">✓ Ready</span>
                    </div>
                  )}
                </div>

                {/* Patient Image Upload */}
                <div className="bg-blue-50 p-3 rounded-lg border-2 border-blue-200">
                  <label className="block text-xs font-bold text-gray-800 mb-2 flex items-center gap-2">
                    📸 Patient Photo
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files[0];
                      const dataUrl = await fileToDataUrl(file);
                      setPatientImageDataUrl(dataUrl);
                      toast.success('✓ Photo added');
                    }}
                    className="block w-full text-xs"
                  />
                  {patientImageDataUrl && (
                    <div className="mt-2 flex items-center gap-2">
                      <img src={patientImageDataUrl} alt="Patient" className="h-12 w-12 object-cover rounded" />
                      <span className="text-green-600 font-bold text-xs">✓ Ready</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-3">
              <button
                type="button"
                onClick={() => navigate('/doctor/appointments')}
                className="px-4 py-2 border-2 border-gray-400 text-gray-700 rounded-lg text-xs font-bold hover:bg-gray-100"
              >
                ← Back
              </button>

              <button
                type="reset"
                onClick={() => {
                  setMedicines([{ name: '', dosage: '', duration: '', instructions: '' }]);
                  setDiagnosis('');
                  setPrescriptionNotes('');
                }}
                className="px-4 py-2 border-2 border-orange-500 text-orange-700 rounded-lg text-xs font-bold hover:bg-orange-50"
              >
                🔄 Clear
              </button>

              <button
                type="submit"
                disabled={submitting || medicines.every(med => !med.name.trim())}
                className="ml-auto px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold disabled:opacity-50 flex items-center gap-1"
              >
                {submitting ? (
                  <>
                    <span className="inline-block animate-spin">⏳</span> Creating...
                  </>
                ) : (
                  <>
                    ✓ Create Prescription
                  </>
                )}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default DoctorPrescription;


