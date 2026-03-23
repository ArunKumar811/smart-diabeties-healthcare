import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const PatientMedicalRecord = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [weeklySchedule, setWeeklySchedule] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [patient, setPatient] = useState(null);
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddRecord, setShowAddRecord] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  const fetchPatientData = useCallback(async () => {
    try {
      const response = await api.get(`/doctor/patients/${patientId}/records`);
      setPatient(response.data.patient);
      setMedicalRecords(response.data.medicalRecords);
      setPrescriptions(response.data.prescriptions);
    } catch (error) {
      toast.error('Failed to fetch patient data');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  // new: fetch weekly schedule so doctor can scroll date-wise patients
  const fetchWeeklySchedule = useCallback(async () => {
    try {
      const response = await api.get('/doctor/weekly-schedule');
      setWeeklySchedule(response.data.weeklySchedule);
      // default select today if available, otherwise first day
      const todayStr = new Date().toISOString().split('T')[0];
      const match = Object.values(response.data.weeklySchedule || {}).find(d => d.date === todayStr);
      if (match) {
        setSelectedDate(todayStr);
      } else {
        const first = Object.values(response.data.weeklySchedule || {})[0];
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

    if (!formData.chiefComplaint.trim() || !formData.diagnosis.trim() || !formData.symptoms.trim()) {
      toast.error('Please enter chief complaint, diagnosis and symptoms');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/doctor/medical-records', {
        patientId,
        chiefComplaint: formData.chiefComplaint?.trim() || '',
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

        {/* date selector bar */}
        {weeklySchedule && (
          <div className="flex space-x-2 overflow-x-auto py-2">
            {Object.entries(weeklySchedule).map(([day, info]) => (
              <button
                key={info.date}
                onClick={() => setSelectedDate(info.date)}
                className={`px-4 py-2 rounded-md whitespace-nowrap flex-shrink-0 text-sm font-medium transition-colors ${selectedDate === info.date
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
              >
                {info.displayDate} ({info.totalAppointments}/{info.totalAppointments + info.availableSlots})
              </button>
            ))}
          </div>
        )}

        {/* patient cards for selected date */}
        {weeklySchedule && (!selectedDate || (selectedDayInfo && selectedDayInfo.appointments.length > 0)) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[60vh] overflow-y-auto">
            {selectedDate &&
              selectedDayInfo?.appointments?.map((apt) => {
                const pat = apt.patientId;
                return (
                  <div
                    key={apt._id}
                    onClick={() => navigate(`/doctor/patients-medical-records/${pat._id}`)}
                    className="bg-white shadow rounded-lg p-6 hover:shadow-lg cursor-pointer transition"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {pat.userId?.firstName} {pat.userId?.lastName}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">{pat.userId?.phone}</p>
                        {pat.userId?.dateOfBirth && (
                          <p className="text-sm text-gray-500 mt-1">
                            Age: {new Date().getFullYear() - new Date(pat.userId.dateOfBirth).getFullYear()} years
                          </p>
                        )}
                        {pat.bloodGroup && (
                          <p className="text-sm text-gray-500">Blood Group: {pat.bloodGroup}</p>
                        )}
                        {apt.appointmentDate && (
                          <p className="text-sm text-gray-500 mt-1">
                            Time: {new Date(apt.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                      </div>
                      <div className="text-3xl">👤</div>
                    </div>
                    <button className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg text-sm font-medium">
                      View Records
                    </button>
                  </div>
                );
              })}
          </div>
        ) : (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <p className="text-gray-500">No patients pending for this date</p>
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
                  required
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

          {medicalRecords.length > 0 ? (
            <div className="space-y-4">
              {medicalRecords.map((record) => (
                <div key={record._id} className="border-l-4 border-blue-500 rounded-lg p-4 bg-blue-50 hover:bg-blue-100 transition">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900">
                        {record.sourceType === 'patient_health_data' ? 'Patient Submitted Health Entry' : 'Medical Visit Record'}
                      </h4>
                      <p className="text-xs text-gray-600 mt-1">
                        {new Date(record.createdAt).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })} at {new Date(record.createdAt).toLocaleTimeString()}
                      </p>
                      {record.doctorId && (
                        <p className="text-xs text-gray-500 mt-1">
                          Doctor: Dr. {record.doctorId?.userId?.firstName} {record.doctorId?.userId?.lastName}
                        </p>
                      )}
                    </div>
                  </div>

                  {record.chiefComplaint && (
                    <div className="mb-3 pb-3 border-b">
                      <p className="text-xs font-medium text-gray-600 mb-1">Chief Complaint:</p>
                      <p className="text-sm text-gray-700 bg-white rounded p-2">{record.chiefComplaint}</p>
                    </div>
                  )}

                  {/* Symptoms */}
                  {record.symptoms && (
                    <div className="mb-3 pb-3 border-b">
                      <p className="text-xs font-medium text-gray-600 mb-1">Symptoms:</p>
                      <div className="flex flex-wrap gap-2">
                        {(Array.isArray(record.symptoms)
                          ? record.symptoms
                          : record.symptoms.split(',')).map((symptom, idx) => (
                            <span key={idx} className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-xs font-medium">
                              {symptom.trim()}
                            </span>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Vital Signs */}
                  {record.vitalSigns && Object.keys(record.vitalSigns).some(key => record.vitalSigns[key]) && (
                    <div className="mb-3 pb-3 border-b">
                      <p className="text-xs font-medium text-gray-600 mb-2">📊 Vital Signs:</p>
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

                  {/* Glucose Monitoring (patient health entry fields) */}
                  {record.glucoseMonitoring && Object.values(record.glucoseMonitoring).some(value => value !== null && value !== undefined && value !== '') && (
                    <div className="mb-3 pb-3 border-b">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-medium text-gray-600">Core Glucose Monitoring Values:</p>
                        {record.glucoseMonitoring.testDate && (
                          <p className="text-xs text-gray-600">Test Date: {new Date(record.glucoseMonitoring.testDate).toLocaleDateString()}</p>
                        )}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="min-w-full text-sm bg-white border border-gray-200 rounded">
                          <thead>
                            <tr className="bg-gray-50 text-gray-700">
                              <th className="px-3 py-2 text-left font-semibold">Metric</th>
                              <th className="px-3 py-2 text-left font-semibold">Result</th>
                              <th className="px-3 py-2 text-left font-semibold">Normal Range</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {(record.glucoseMonitoring.fastingPlasmaGlucose || record.glucoseMonitoring.fastingPlasmaGlucose === 0) && (
                              <tr>
                                <td className="px-3 py-2">Fasting Sugar (Before Eating)</td>
                                <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.fastingPlasmaGlucose} mg/dL</td>
                                <td className="px-3 py-2 text-gray-600">70-100 mg/dL</td>
                              </tr>
                            )}
                            {(record.glucoseMonitoring.postprandialGlucose || record.glucoseMonitoring.postprandialGlucose === 0) && (
                              <tr>
                                <td className="px-3 py-2">Postprandial Sugar (After Eating)</td>
                                <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.postprandialGlucose} mg/dL</td>
                                <td className="px-3 py-2 text-gray-600">&lt;140 mg/dL</td>
                              </tr>
                            )}
                            {(record.glucoseMonitoring.randomBloodGlucose || record.glucoseMonitoring.randomBloodGlucose === 0) && (
                              <tr>
                                <td className="px-3 py-2">Random Blood Glucose</td>
                                <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.randomBloodGlucose} mg/dL</td>
                                <td className="px-3 py-2 text-gray-600">&lt;200 mg/dL</td>
                              </tr>
                            )}
                            {(record.glucoseMonitoring.hba1c || record.glucoseMonitoring.hba1c === 0) && (
                              <tr>
                                <td className="px-3 py-2">HbA1c</td>
                                <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.hba1c}%</td>
                                <td className="px-3 py-2 text-gray-600">&lt;5.7%</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      {((record.glucoseMonitoring.serumInsulin || record.glucoseMonitoring.serumInsulin === 0) || (record.glucoseMonitoring.ogttResult || record.glucoseMonitoring.ogttResult === 0) || (record.glucoseMonitoring.age || record.glucoseMonitoring.age === 0) || record.glucoseMonitoring.gender) && (
                        <div className="mt-3 overflow-x-auto">
                          <p className="text-xs font-medium text-gray-600 mb-2">Optional Glucose Metrics:</p>
                          <table className="min-w-full text-sm bg-white border border-gray-200 rounded">
                            <thead>
                              <tr className="bg-gray-50 text-gray-700">
                                <th className="px-3 py-2 text-left font-semibold">Metric</th>
                                <th className="px-3 py-2 text-left font-semibold">Result</th>
                                <th className="px-3 py-2 text-left font-semibold">Normal Range</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {(record.glucoseMonitoring.serumInsulin || record.glucoseMonitoring.serumInsulin === 0) && (
                                <tr>
                                  <td className="px-3 py-2">Serum Insulin</td>
                                  <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.serumInsulin} uIU/mL</td>
                                  <td className="px-3 py-2 text-gray-600">2-19 uIU/mL</td>
                                </tr>
                              )}
                              {(record.glucoseMonitoring.ogttResult || record.glucoseMonitoring.ogttResult === 0) && (
                                <tr>
                                  <td className="px-3 py-2">OGTT Result</td>
                                  <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.ogttResult} mg/dL</td>
                                  <td className="px-3 py-2 text-gray-600">&lt;140 mg/dL</td>
                                </tr>
                              )}
                              {(record.glucoseMonitoring.age || record.glucoseMonitoring.age === 0) && (
                                <tr>
                                  <td className="px-3 py-2">Age</td>
                                  <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.age} yrs</td>
                                  <td className="px-3 py-2 text-gray-600">-</td>
                                </tr>
                              )}
                              {record.glucoseMonitoring.gender && (
                                <tr>
                                  <td className="px-3 py-2">Gender</td>
                                  <td className="px-3 py-2 font-semibold text-gray-900">{record.glucoseMonitoring.gender}</td>
                                  <td className="px-3 py-2 text-gray-600">-</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {record.glucoseMonitoring.remarks && (
                        <div className="mt-2 bg-white rounded p-2 border border-gray-100">
                          <p className="text-xs font-medium text-gray-600 mb-1">Remarks:</p>
                          <p className="text-sm text-gray-700">{record.glucoseMonitoring.remarks}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Lab Tests */}
                  {Array.isArray(record.labTests) && record.labTests.length > 0 && (
                    <div className="mb-3 pb-3 border-b">
                      <p className="text-xs font-medium text-gray-600 mb-2">Lab Tests:</p>
                      <div className="space-y-2">
                        {record.labTests.map((test, idx) => (
                          <div key={`${record._id}-lab-${idx}`} className="bg-white p-2 rounded border border-blue-100 flex flex-col md:flex-row md:items-center md:justify-between gap-1">
                            <p className="text-sm font-medium text-gray-900">{test.testName || 'Test'}</p>
                            <p className="text-sm text-gray-700">
                              {test.result ?? 'N/A'}
                              {test.normalRange ? ` (Normal: ${test.normalRange})` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Diagnosis */}
                  <div className="mb-3 pb-3 border-b">
                    <p className="text-xs font-medium text-gray-600 mb-1">Diagnosis:</p>
                    <p className="text-sm text-gray-700 bg-white rounded p-2">{record.diagnosis}</p>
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

                  {/* Image URL */}
                  {record.imageUrl && (
                    <div className="mb-3 pb-3 border-b">
                      <p className="text-xs font-medium text-gray-600 mb-1">Image URL:</p>
                      <a
                        href={record.imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm text-indigo-600 break-all hover:text-indigo-700"
                      >
                        {record.imageUrl}
                      </a>
                    </div>
                  )}

                  {/* Notes */}
                  {record.notes && (
                    <div>
                      <p className="text-xs font-medium text-gray-600 mb-1">Additional Notes:</p>
                      <p className="text-sm text-gray-600 bg-white rounded p-2 italic">{record.notes}</p>
                    </div>
                  )}
                </div>
              ))}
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
                    {(prescription.medicines || []).map((medicine, index) => (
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
    </div>
  );
};

export default PatientMedicalRecord;

