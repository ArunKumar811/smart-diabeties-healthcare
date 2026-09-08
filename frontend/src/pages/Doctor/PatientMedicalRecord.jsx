import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const PatientMedicalRecord = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [patients, setPatients] = useState([]); // legacy, kept for fallback
  const [weeklySchedule, setWeeklySchedule] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [patient, setPatient] = useState(null);
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [labReports, setLabReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const activeAppointmentId = new URLSearchParams(location.search).get('appointmentId');

  const [formData, setFormData] = useState({
    chiefComplaint: '',
    symptoms: '',
    diagnosis: '',
    treatmentPlan: '',
    followUpDate: '',
    vitalSigns: {
      bloodPressure: '',
      temperature: '',
      heartRate: '',
      respiratoryRate: '',
      oxygenSaturation: '',
      glucose: '',
      weight: ''
    },
    notes: ''
  });

  const renderDiagnosisStatus = (diagnosis, status) => {
    const diag = (diagnosis || '').toLowerCase().trim();
    const stat = (status || '').toLowerCase().trim();
    if (diag.includes('completed') || diag.includes('reviewed') || stat === 'completed') {
      return { label: 'Completed', color: 'emerald' };
    }
    return { label: 'Pending Review', color: 'amber' };
  }

  const fetchPatientData = useCallback(async () => {
    try {
      const response = await api.get(`/doctor/patients/${patientId}/records`);
      setPatient(response.data.patient);
      setMedicalRecords(response.data.medicalRecords);
      setPrescriptions(response.data.prescriptions);
      setLabReports(response.data.labReports || []);
    } catch (error) {
      toast.error('Failed to fetch patient data');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  // new: fetch weekly schedule so doctor can scroll date-wise patients
  const fetchWeeklySchedule = useCallback(async () => {
    try {
      const [scheduleResponse, patientsResponse] = await Promise.all([
        api.get('/doctor/weekly-schedule'),
        api.get('/doctor/patients')
      ]);

      setWeeklySchedule(scheduleResponse.data.weeklySchedule);
      const allPatients = Array.isArray(patientsResponse.data) ? patientsResponse.data : [];
      const patientsWithHistory = allPatients.filter((pat) => {
        const hasVisits = Array.isArray(pat.visits) && pat.visits.length > 0;
        const hasHealthData = Array.isArray(pat.healthData) && pat.healthData.length > 0;
        const hasMedicalHistory = Array.isArray(pat.medicalHistory) && pat.medicalHistory.length > 0;
        const hasLabReports = Array.isArray(pat.labReports) && pat.labReports.length > 0;
        return hasVisits || hasHealthData || hasMedicalHistory || hasLabReports;
      });
      setPatients(patientsWithHistory);

      // default select today if available, otherwise first day
      const todayStr = new Date().toISOString().split('T')[0];
      const match = Object.values(scheduleResponse.data.weeklySchedule || {}).find(d => d.date === todayStr);
      if (match) {
        setSelectedDate(todayStr);
      } else {
        const first = Object.values(scheduleResponse.data.weeklySchedule || {})[0];
        if (first) setSelectedDate(first.date);
      }
    } catch (error) {
      toast.error('Failed to fetch schedule');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (patientId) {
      fetchPatientData();
    } else {
      fetchWeeklySchedule();
    }
  }, [patientId, fetchPatientData, fetchWeeklySchedule]);

  useEffect(() => {
    const shouldOpenAddForm = new URLSearchParams(location.search).get('add') === '1';
    if (shouldOpenAddForm) {
      setShowAddRecord(true);
    }
  }, [location.search]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleVitalSignChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      vitalSigns: {
        ...formData.vitalSigns,
        [name]: value
      }
    });
  };

  const addMedicalRecord = async (e) => {
    e.preventDefault();

    if (!formData.diagnosis.trim() || !formData.symptoms.trim()) {
      toast.error('Please enter diagnosis and symptoms');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/doctor/medical-records', {
        patientId,
        appointmentId: activeAppointmentId || undefined,
        chiefComplaint: formData.chiefComplaint || formData.symptoms,
        symptoms: formData.symptoms.split(',').map(s => s.trim()),
        diagnosis: formData.diagnosis,
        vitalSigns: {
          bloodPressure: formData.vitalSigns.bloodPressure || null,
          temperature: formData.vitalSigns.temperature ? parseFloat(formData.vitalSigns.temperature) : null,
          heartRate: formData.vitalSigns.heartRate ? parseInt(formData.vitalSigns.heartRate) : null,
          respiratoryRate: formData.vitalSigns.respiratoryRate ? parseInt(formData.vitalSigns.respiratoryRate) : null,
          oxygenSaturation: formData.vitalSigns.oxygenSaturation ? parseInt(formData.vitalSigns.oxygenSaturation) : null,
          glucose: formData.vitalSigns.glucose ? parseInt(formData.vitalSigns.glucose) : null,
          weight: formData.vitalSigns.weight ? parseFloat(formData.vitalSigns.weight) : null
        },
        treatmentPlan: formData.treatmentPlan,
        followUpDate: formData.followUpDate || null,
        notes: formData.notes
      });
      toast.success('Medical record added successfully');
      setFormData({
        chiefComplaint: '',
        symptoms: '',
        diagnosis: '',
        treatmentPlan: '',
        followUpDate: '',
        vitalSigns: {
          bloodPressure: '',
          temperature: '',
          heartRate: '',
          respiratoryRate: '',
          oxygenSaturation: '',
          glucose: '',
          weight: ''
        },
        notes: ''
      });
      setShowAddRecord(false);
      fetchPatientData();
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Failed to add medical record';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordSelect = (record) => {
    setSelectedRecord(record);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const normalizeSymptoms = (record) => {
    const rawSymptoms = Array.isArray(record?.symptoms)
      ? record.symptoms
      : (typeof record?.symptoms === 'string' ? record.symptoms.split(',') : []);

    let symptomsList = rawSymptoms
      .map((s) => String(s || '').trim())
      .filter(Boolean);

    // Include chief complaint if it's not already in the list
    if (record?.chiefComplaint && !symptomsList.some(s => s.toLowerCase() === record.chiefComplaint.toLowerCase())) {
      symptomsList.unshift(record.chiefComplaint);
    }

    if (symptomsList.length > 0) return symptomsList;

    if (record?.sourceType === 'patient_health_data' && record?.glucoseMonitoring) {
      const gm = record.glucoseMonitoring;
      const derived = [];
      if (gm.fastingPlasmaGlucose !== undefined && gm.fastingPlasmaGlucose !== null) derived.push(`FBS ${gm.fastingPlasmaGlucose} mg/dL`);
      if (gm.postprandialGlucose !== undefined && gm.postprandialGlucose !== null) derived.push(`PPBS ${gm.postprandialGlucose} mg/dL`);
      if (gm.randomBloodGlucose !== undefined && gm.randomBloodGlucose !== null) derived.push(`RBS ${gm.randomBloodGlucose} mg/dL`);
      if (gm.hba1c !== undefined && gm.hba1c !== null) derived.push(`HbA1c ${gm.hba1c}%`);
      if (gm.remarks) derived.push(`Remarks: ${gm.remarks}`);
      return derived;
    }

    return [];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading...</div>
      </div>
    );
  }

  const selectedDayInfo = weeklySchedule
    ? Object.values(weeklySchedule).find((entry) => entry.date === selectedDate)
    : null;
  const sortedDayAppointments = selectedDayInfo?.appointments
    ? [...selectedDayInfo.appointments].sort((a, b) => {
      const dateA = new Date(a.appointmentDate).getTime();
      const dateB = new Date(b.appointmentDate).getTime();
      if (dateA !== dateB) return dateA - dateB;

      const parseTime = (timeStr) => {
        if (!timeStr) return 0;
        const [time, modifier] = timeStr.trim().split(' ');
        if (!time) return 0;
        let [hours, minutes] = time.split(':').map(Number);
        if (modifier === 'PM' && hours !== 12) hours += 12;
        if (modifier === 'AM' && hours === 12) hours = 0;
        return hours * 60 + (minutes || 0);
      };
      return parseTime(a.timeSlot?.startTime) - parseTime(b.timeSlot?.startTime);
    })
    : [];

  // Show schedule / date-wise patient list when not viewing an individual record
  if (!patientId) {
    return (
      <div className="space-y-6">
        <div className="mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
            Scheduled Patients
          </h1>
          <p className="text-gray-600">
            Scroll through dates (max 10 appointments per day). Tap a patient to view their records.
          </p>
        </div>

        {/* vertical date sections */}
        {weeklySchedule && (
          <div className="space-y-12">
            {Object.entries(weeklySchedule).map(([day, info]) => {
              const dayAppointments = info.appointments || [];
              const sortedApts = [...dayAppointments].sort((a, b) => {
                const parseTime = (timeStr) => {
                  if (!timeStr) return 0;
                  const [time, modifier] = timeStr.trim().split(' ');
                  if (!time) return 0;
                  let [hours, minutes] = time.split(':').map(Number);
                  if (modifier === 'PM' && hours !== 12) hours += 12;
                  if (modifier === 'AM' && hours === 12) hours = 0;
                  return hours * 60 + (minutes || 0);
                };
                return parseTime(a.timeSlot?.startTime) - parseTime(b.timeSlot?.startTime);
              });

              const seenPatientIds = new Set();
              const uniqueApts = sortedApts.filter((apt) => {
                const pid = apt?.patientId?._id;
                if (!pid) return false;
                const key = String(pid);
                if (seenPatientIds.has(key)) return false;
                seenPatientIds.add(key);
                return true;
              });

              if (uniqueApts.length === 0) return null;

              return (
                <div key={info.date} className="space-y-6">
                  <div className="flex items-center gap-4 bg-indigo-50/50 p-4 rounded-[2rem] border border-indigo-100 overflow-hidden sticky top-6 z-20 backdrop-blur-sm shadow-sm transition-all hover:bg-indigo-100/50">
                    <div className="bg-indigo-600 text-white w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black leading-tight shadow-md">
                      <span className="text-[10px] uppercase font-bold">{info.displayDate.split(',')[0]}</span>
                      <span className="text-lg font-black">{info.date.split('-')[2]}</span>
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-slate-900 tracking-tight">
                        {info.displayDate}
                      </h3>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                        {uniqueApts.length} patient{uniqueApts.length !== 1 ? 's' : ''} • {info.availableSlots} slots left
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ml-6 lg:ml-12 border-l-4 border-slate-100 pl-6 lg:pl-10">
                    {uniqueApts.map((apt) => {
                      const pat = apt.patientId;
                      if (!pat) return null;
                      return (
                        <div
                          key={apt._id}
                          onClick={() => navigate(`/doctor/patients-medical-records/${pat._id}`)}
                          className="bg-white shadow-sm border border-slate-200 rounded-2xl p-6 hover:shadow-xl hover:border-indigo-200 cursor-pointer transition-all duration-300 relative group overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-bl-[4rem] -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>

                          <div className="relative z-10">
                            <div className="flex items-start justify-between mb-4">
                              <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-700 font-black text-2xl shadow-inner">
                                {pat.userId?.firstName?.charAt(0) || 'P'}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <h3 className="text-xl font-bold text-slate-900 line-clamp-1">
                                {pat.userId?.firstName} {pat.userId?.lastName}
                              </h3>
                              <p className="text-sm font-medium text-slate-500">{pat.userId?.phone || 'No Phone'}</p>
                            </div>

                            <div className="mt-6 flex flex-wrap gap-2">
                              {pat.bloodGroup && (
                                <span className="px-2 py-1 bg-rose-50 text-rose-600 text-[10px] font-bold rounded-lg border border-rose-100">
                                  Type {pat.bloodGroup}
                                </span>
                              )}
                              <span className="px-2 py-1 bg-slate-50 text-slate-600 text-[10px] font-bold rounded-lg border border-slate-100">
                                Age: {pat.userId?.dateOfBirth ? new Date().getFullYear() - new Date(pat.userId.dateOfBirth).getFullYear() : 'N/A'}
                              </span>
                            </div>

                            <button className="mt-6 w-full bg-slate-900 hover:bg-indigo-600 text-white py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-colors shadow-sm">
                              Open Full Records
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* fallback: show patients who already have historical records/lab reports */}
        {patients.length > 0 && (
          <div className="mt-8">
            <div className="mb-4">
              <h2 className="text-xl font-semibold text-gray-900">Patients With Existing Records</h2>
              <p className="text-sm text-gray-600 mt-1">
                No appointment needed. Open any patient to review past records and lab reports.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {(() => {
                const scheduledIds = new Set();
                if (weeklySchedule) {
                  Object.values(weeklySchedule).forEach((info) => {
                    (info?.appointments || []).forEach((apt) => {
                      const pid = apt?.patientId?._id;
                      if (pid) scheduledIds.add(String(pid));
                    });
                  });
                }
                return patients.filter((p) => !scheduledIds.has(String(p?._id)));
              })().map((pat) => (
                <div
                  key={pat._id}
                  onClick={() => navigate(`/doctor/patients-medical-records/${pat._id}`)}
                  className="bg-white shadow rounded-lg p-6 hover:shadow-lg cursor-pointer transition border border-blue-100"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {pat.userId?.firstName} {pat.userId?.lastName}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">{pat.userId?.phone || 'No phone'}</p>
                      {pat.bloodGroup && (
                        <p className="text-sm text-gray-500 mt-1">Blood Group: {pat.bloodGroup}</p>
                      )}
                      <p className="text-xs text-blue-700 font-medium mt-2">
                        Visits: {Array.isArray(pat.visits) ? pat.visits.length : 0} | Lab reports: {Array.isArray(pat.labReports) ? pat.labReports.length : 0}
                      </p>
                    </div>
                    <div className="text-3xl">📁</div>
                  </div>
                  <button className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg text-sm font-medium">
                    Review Records
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Patient not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Medical Records - {patient.userId?.firstName} {patient.userId?.lastName}
        </h1>
        <p className="text-gray-600">View and manage patient medical history and records</p>
      </div>

      {/* Patient Info Card */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
          Patient Information
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg p-4">
            <p className="text-xs font-medium text-gray-500 uppercase">Full Name</p>
            <p className="text-lg font-semibold text-gray-900 mt-1">
              {patient.userId?.firstName} {patient.userId?.lastName}
            </p>
          </div>
          <div className="bg-white rounded-lg p-4">
            <p className="text-xs font-medium text-gray-500 uppercase">Date of Birth</p>
            <p className="text-lg font-semibold text-gray-900 mt-1">
              {patient.userId?.dateOfBirth ? new Date(patient.userId.dateOfBirth).toLocaleDateString() : 'N/A'}
            </p>
          </div>
          <div className="bg-white rounded-lg p-4">
            <p className="text-xs font-medium text-gray-500 uppercase">Phone</p>
            <p className="text-lg font-semibold text-gray-900 mt-1">{patient.userId?.phone}</p>
          </div>
          <div className="bg-white rounded-lg p-4">
            <p className="text-xs font-medium text-gray-500 uppercase">Blood Group</p>
            <p className="text-lg font-semibold text-gray-900 mt-1">{patient.bloodGroup || 'N/A'}</p>
          </div>
        </div>
      </div>

      {/* Medical History Section */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg leading-6 font-medium text-gray-900">
              Medical Records Received from Patient
            </h3>
            <button
              onClick={() => setShowAddRecord(!showAddRecord)}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
            >
              {showAddRecord ? 'Cancel' : '+ Add New Record'}
            </button>
          </div>

          {showAddRecord && (
            <form onSubmit={addMedicalRecord} className="space-y-4">
              {/* Chief Complaint */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Chief Complaint <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="chiefComplaint"
                  className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., Chest pain, Persistent cough..."
                  value={formData.chiefComplaint}
                  onChange={handleInputChange}
                />
              </div>

              {/* Symptoms */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Symptoms <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="symptoms"
                  rows={2}
                  className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="Enter patient symptoms separated by comma (e.g., cough, fever, headache)..."
                  value={formData.symptoms}
                  onChange={handleInputChange}
                  required
                />
              </div>

              {/* Vital Signs */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-sm font-semibold text-gray-900 mb-4">Vital Signs</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Blood Pressure (mmHg)
                    </label>
                    <input
                      type="text"
                      name="bloodPressure"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="120/80"
                      value={formData.vitalSigns.bloodPressure}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Temperature (°C)
                    </label>
                    <input
                      type="number"
                      name="temperature"
                      step="0.1"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="37.5"
                      value={formData.vitalSigns.temperature}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Heart Rate (bpm)
                    </label>
                    <input
                      type="number"
                      name="heartRate"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="72"
                      value={formData.vitalSigns.heartRate}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Respiratory Rate (breaths/min)
                    </label>
                    <input
                      type="number"
                      name="respiratoryRate"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="16"
                      value={formData.vitalSigns.respiratoryRate}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Oxygen Saturation (%)
                    </label>
                    <input
                      type="number"
                      name="oxygenSaturation"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="98"
                      value={formData.vitalSigns.oxygenSaturation}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Sugar Level (mg/dL)
                    </label>
                    <input
                      type="number"
                      name="glucose"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="120"
                      value={formData.vitalSigns.glucose}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      name="weight"
                      step="0.1"
                      className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      placeholder="70"
                      value={formData.vitalSigns.weight}
                      onChange={handleVitalSignChange}
                    />
                  </div>
                </div>
              </div>

              {/* Diagnosis */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Diagnosis <span className="text-red-500">*</span>
                </label>
                <textarea
                  name="diagnosis"
                  rows={3}
                  className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="Enter diagnosis..."
                  value={formData.diagnosis}
                  onChange={handleInputChange}
                  required
                />
              </div>

              {/* Treatment Plan */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Treatment Plan
                </label>
                <textarea
                  name="treatmentPlan"
                  rows={3}
                  className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="Enter treatment plan, medications, lifestyle changes..."
                  value={formData.treatmentPlan}
                  onChange={handleInputChange}
                />
              </div>

              {/* Follow-up Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Follow-up Date
                </label>
                <input
                  type="date"
                  name="followUpDate"
                  className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  value={formData.followUpDate}
                  onChange={handleInputChange}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Additional Notes
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="Any additional notes or observations..."
                  value={formData.notes}
                  onChange={handleInputChange}
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAddRecord(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Record'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Medical History */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
            Medical History
          </h3>

          {selectedRecord && (
            <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-indigo-700">Selected Record</p>
                  <p className="text-sm text-gray-700 mt-1">{selectedRecord.chiefComplaint || 'Untitled record'} • {new Date(selectedRecord.createdAt).toLocaleString()}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="text-xs font-semibold uppercase tracking-widest text-indigo-700 hover:text-indigo-900"
                >
                  Clear selection
                </button>
              </div>
            </div>
          )}

          {medicalRecords.length > 0 ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {medicalRecords.map((record) => {
                const symptoms = normalizeSymptoms(record);
                const gm = record.glucoseMonitoring || {};
                const hasGlucoseData = [
                  gm.fastingPlasmaGlucose,
                  gm.postprandialGlucose,
                  gm.randomBloodGlucose,
                  gm.hba1c,
                  gm.serumInsulin,
                  gm.ogttResult,
                  gm.age,
                  gm.gender
                ].some((v) => v !== undefined && v !== null && v !== '');

                return (
                  <div
                    key={record._id}
                    onClick={() => handleRecordSelect(record)}
                    className={`border-l-4 rounded-xl p-6 transition-all duration-300 hover:scale-[1.01] hover:shadow-md cursor-pointer ${selectedRecord?._id === record._id ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-200' : 'border-slate-300 bg-slate-50'}`}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${renderDiagnosisStatus(record.diagnosis, record.status).color === 'emerald' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          <div className={`font-black text-[10px] uppercase ${renderDiagnosisStatus(record.diagnosis, record.status).color === 'amber' ? 'animate-pulse' : ''}`}>
                            {renderDiagnosisStatus(record.diagnosis, record.status).label}
                          </div>
                        </div>
                        <div>
                          <h4 className="text-base font-bold text-slate-900">
                            📋 Medical Visit Record
                          </h4>
                          <p className="text-xs text-gray-600 mt-1">
                            {new Date(record.visitDate || record.createdAt).toLocaleDateString('en-US', {
                              weekday: 'long',
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                          {record.doctorId && (
                            <p className="text-xs text-indigo-600 font-bold mt-1">
                              Dr. {record.doctorId?.userId?.firstName} {record.doctorId?.userId?.lastName}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Symptoms */}
                    {symptoms.length > 0 && (
                      <div className="mb-3 pb-3 border-b">
                        <p className="text-xs font-medium text-gray-600 mb-1">Symptoms:</p>
                        <div className="flex flex-wrap gap-2">
                          {symptoms.map((symptom, idx) => (
                            <span key={idx} className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-xs font-medium">
                              {symptom.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Patient-submitted glucose details */}
                    {hasGlucoseData && (
                      <div className="mb-3 pb-3 border-b">
                        <p className="text-xs font-medium text-gray-600 mb-2">Glucose Monitoring Details:</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {gm.fastingPlasmaGlucose !== undefined && gm.fastingPlasmaGlucose !== null && (
                            <div className="bg-white p-2 rounded border border-blue-100">
                              <p className="text-xs text-gray-600">FBS</p>
                              <p className="text-sm font-semibold text-gray-900">{gm.fastingPlasmaGlucose} mg/dL</p>
                            </div>
                          )}
                          {gm.postprandialGlucose !== undefined && gm.postprandialGlucose !== null && (
                            <div className="bg-white p-2 rounded border border-blue-100">
                              <p className="text-xs text-gray-600">PPBS</p>
                              <p className="text-sm font-semibold text-gray-900">{gm.postprandialGlucose} mg/dL</p>
                            </div>
                          )}
                          {gm.randomBloodGlucose !== undefined && gm.randomBloodGlucose !== null && (
                            <div className="bg-white p-2 rounded border border-blue-100">
                              <p className="text-xs text-gray-600">RBS</p>
                              <p className="text-sm font-semibold text-gray-900">{gm.randomBloodGlucose} mg/dL</p>
                            </div>
                          )}
                          {gm.hba1c !== undefined && gm.hba1c !== null && (
                            <div className="bg-white p-2 rounded border border-blue-100">
                              <p className="text-xs text-gray-600">HbA1c</p>
                              <p className="text-sm font-semibold text-gray-900">{gm.hba1c}%</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Vitals Signs Card (nested inside visit record) */}
                    {record.vitalSigns && Object.values(record.vitalSigns).some(v => v !== null && v !== '') && (
                      <div className="mb-3 pb-3 border-b">
                        <p className="text-xs font-medium text-gray-600 mb-2">Vitals Captured:</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {record.vitalSigns.bloodPressure && (
                            <div className="bg-white p-2 rounded border border-blue-100">
                              <p className="text-xs text-gray-600 font-medium">Blood Pressure</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.bloodPressure}</p>
                            </div>
                          )}
                          {record.vitalSigns.temperature && (
                            <div className="bg-white p-2 rounded border border-red-100">
                              <p className="text-xs text-gray-600 font-medium">Temperature</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.temperature}°C</p>
                            </div>
                          )}
                          {record.vitalSigns.heartRate && (
                            <div className="bg-white p-2 rounded border border-pink-100">
                              <p className="text-xs text-gray-600 font-medium">Heart Rate</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.heartRate} bpm</p>
                            </div>
                          )}
                          {record.vitalSigns.respiratoryRate && (
                            <div className="bg-white p-2 rounded border border-green-100">
                              <p className="text-xs text-gray-600 font-medium">Respiratory Rate</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.respiratoryRate} /min</p>
                            </div>
                          )}
                          {record.vitalSigns.oxygenSaturation && (
                            <div className="bg-white p-2 rounded border border-cyan-100">
                              <p className="text-xs text-gray-600 font-medium">SpO2</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.oxygenSaturation}%</p>
                            </div>
                          )}
                          {record.vitalSigns.glucose && (
                            <div className="bg-white p-2 rounded border border-purple-100">
                              <p className="text-xs text-gray-600 font-medium">Glucose</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.glucose} mg/dL</p>
                            </div>
                          )}
                          {record.vitalSigns.weight && (
                            <div className="bg-white p-2 rounded border border-orange-100">
                              <p className="text-xs text-gray-600 font-medium">Weight</p>
                              <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.weight} kg</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Lab Tests (if any in record) */}
                    {record.labTests && record.labTests.length > 0 && (
                      <div className="mb-3 pb-3 border-b">
                        <p className="text-xs font-medium text-gray-600 mb-2">Internal Lab Tests:</p>
                        <div className="space-y-2">
                          {record.labTests.map((test, idx) => (
                            <div key={idx} className="flex justify-between text-sm bg-indigo-50/30 p-2 rounded">
                              <span className="font-medium text-slate-700">{test.testName}</span>
                              <span className="text-indigo-600 font-bold">{test.result} {test.unit}</span>
                              {test.normalRange && <span className="text-xs text-slate-400">Ref: {test.normalRange}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mb-3 pb-3 border-b">
                      <p className="text-xs font-medium text-gray-600 mb-1">Diagnosis:</p>
                      <p className="text-sm text-gray-700 bg-white rounded p-2">
                        {record.status?.toLowerCase() === 'completed'
                          ? 'Completed'
                          : (record.diagnosis || 'Pending Review')
                        }
                      </p>
                    </div>

                    {/* Treatment Plan */}
                    {record.treatmentPlan && (
                      <div className="mb-3 pb-3 border-b">
                        <p className="text-xs font-medium text-gray-600 mb-1">Treatment Plan:</p>
                        <p className="text-sm text-gray-700 bg-white rounded p-2">{record.treatmentPlan}</p>
                      </div>
                    )}

                    {/* Follow-up Date */}
                    {record.followUpDate && (
                      <div className="mb-3 pb-3 bg-green-100 border border-green-300 p-2 rounded">
                        <p className="text-xs font-medium text-green-900">
                          📅 Follow-up Appointment: {new Date(record.followUpDate).toLocaleDateString()}
                        </p>
                      </div>
                    )}

                    {/* Notes */}
                    {record.notes && (
                      <div>
                        <p className="text-xs font-medium text-gray-600 mb-1">Additional Notes:</p>
                        <p className="text-sm text-gray-600 bg-white rounded p-2 italic">{record.notes}</p>
                      </div>
                    )}

                    {/* Patient-uploaded file */}
                    {record.imageUrl && (
                      <div className="mt-3">
                        <p className="text-xs font-medium text-gray-600 mb-1">Uploaded Report:</p>
                        <a
                          href={record.imageUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center px-3 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                        >
                          Open Uploaded File
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <p className="text-gray-500 text-sm">No medical records found for this patient</p>
              <p className="text-gray-400 text-xs mt-2">Medical records will appear here when received from the patient or added by doctors</p>
            </div>
          )}
        </div>
      </div>

      {/* Prescriptions */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
            Prescriptions for This Patient
          </h3>
          {prescriptions.length > 0 ? (
            <div className="space-y-4">
              {prescriptions.map((prescription) => (
                <div key={prescription._id} className="border-l-4 border-green-500 rounded-lg p-4 bg-green-50 hover:bg-green-100 transition">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900">
                        💊 Prescription
                      </h4>
                      <p className="text-xs text-gray-600 mt-1">
                        {new Date(prescription.createdAt).toLocaleDateString('en-US', {
                          weekday: 'short',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </p>
                      {prescription.doctorId && (
                        <span className="text-xs text-gray-500">
                          Dr. {prescription.doctorId?.userId?.firstName} {prescription.doctorId?.userId?.lastName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2 mt-3">
                    {prescription.medicines?.map((medicine, index) => (
                      <div key={index} className="bg-white rounded p-3 border border-green-100">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <p className="font-semibold text-gray-900">{medicine.name}</p>
                            <p className="text-sm text-gray-600">Dosage: {medicine.dosage}</p>
                            <p className="text-sm text-gray-600">Duration: {medicine.duration}</p>
                            {medicine.instructions && (
                              <p className="text-sm text-gray-500 italic mt-1">Instructions: {medicine.instructions}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <p className="text-gray-500 text-sm">No prescriptions available</p>
            </div>
          )}
        </div>
      </div>

      {/* Lab Reports */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 mb-1">
            Patient Lab Reports
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            {labReports.length} report(s) available for review
          </p>

          {labReports.length > 0 ? (
            <div className="space-y-4">
              {labReports.map((report, index) => (
                <div key={report._id || report.reportId || index} className="rounded-lg border border-blue-100 bg-blue-50 p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {report.testType || 'Sugar (Diabetes)'}
                      </p>
                      <p className="text-lg font-semibold text-gray-900">
                        {report.labName || 'Patient Submitted'}
                      </p>
                      <p className="text-sm text-gray-700">
                        {new Date(report.reportDate || report.sampleCollectedDate || Date.now()).toLocaleDateString('en-GB')}
                      </p>
                    </div>
                    <span className="inline-flex items-center justify-center rounded-full bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1">
                      #{index + 1}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {report.tests?.fbs?.result !== undefined && (
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <p className="text-xs text-slate-600 font-semibold">FBS</p>
                        <p className="text-2xl font-bold text-slate-900">{report.tests.fbs.result} <span className="text-sm font-semibold">{report.tests.fbs.unit || 'mg/dL'}</span></p>
                      </div>
                    )}
                    {report.tests?.ppbs?.result !== undefined && (
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <p className="text-xs text-slate-600 font-semibold">PPBS</p>
                        <p className="text-2xl font-bold text-slate-900">{report.tests.ppbs.result} <span className="text-sm font-semibold">{report.tests.ppbs.unit || 'mg/dL'}</span></p>
                      </div>
                    )}
                    {report.tests?.rbs?.result !== undefined && (
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <p className="text-xs text-slate-600 font-semibold">RBS</p>
                        <p className="text-2xl font-bold text-slate-900">{report.tests.rbs.result} <span className="text-sm font-semibold">{report.tests.rbs.unit || 'mg/dL'}</span></p>
                      </div>
                    )}
                    {report.tests?.hba1c?.result !== undefined && (
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <p className="text-xs text-slate-600 font-semibold">HbA1c</p>
                        <p className="text-2xl font-bold text-slate-900">{report.tests.hba1c.result} <span className="text-sm font-semibold">{report.tests.hba1c.unit || '%'}</span></p>
                      </div>
                    )}
                  </div>

                  {report.notes && (
                    <p className="mt-3 text-sm text-gray-700 border-t border-blue-100 pt-3">{report.notes}</p>
                  )}

                  {Array.isArray(report.documents) && report.documents.length > 0 && (
                    <div className="mt-3 border-t border-blue-100 pt-3">
                      <p className="text-xs font-medium text-gray-600 mb-2">Attached Documents:</p>
                      <div className="flex flex-wrap gap-2">
                        {report.documents.map((doc, docIdx) => (
                          <a
                            key={`${report.reportId || index}-doc-${docIdx}`}
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {doc.fileName || `Document ${docIdx + 1}`}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <p className="text-gray-500 text-sm">No lab reports available</p>
            </div>
          )}
        </div>
      </div >
    </div >
  );
};

export default PatientMedicalRecord;
