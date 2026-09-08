import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { Clock, Search, Calendar } from 'lucide-react';
import {
  getHighestGlucoseAlertLevel,
  mapGlucoseAlertToDoctorPriority
} from '../../utils/glucoseAlerts';

const ALERT_META = {
  high: {
    label: 'High',
    badgeClasses: 'bg-rose-100 text-rose-700 border border-rose-200'
  },
  medium: {
    label: 'Medium',
    badgeClasses: 'bg-amber-100 text-amber-700 border border-amber-200'
  },
  normal: {
    label: 'Normal',
    badgeClasses: 'bg-emerald-100 text-emerald-700 border border-emerald-200'
  }
};

const getAlertMeta = (status) => ALERT_META[status] || ALERT_META.normal;

const DoctorPrescription = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [groupedPatients, setGroupedPatients] = useState({});
  const [dates, setDates] = useState([]);
  const [patient, setPatient] = useState(null);
  const [patientRecords, setPatientRecords] = useState([]);
  const [patientRecordsByPatientId, setPatientRecordsByPatientId] = useState({});
  const [prescriptions, setPrescriptions] = useState([]);
  const [labReports, setLabReports] = useState([]);
  const [medicines, setMedicines] = useState([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [appointmentTimers, setAppointmentTimers] = useState({});
  const [prescriptionAccess, setPrescriptionAccess] = useState({});
  const [doctorSealDataUrl, setDoctorSealDataUrl] = useState(null);
  const [patientImageDataUrl, setPatientImageDataUrl] = useState(null);
  const [expandedPatient, setExpandedPatient] = useState(null);

  const parseDateValue = (value) => {
    if (!value) return null;
    if (value instanceof Date) {
      return new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
    if (typeof value === 'string') {
      // Prefer the date portion only so booking dates do not shift across time zones.
      const dateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (dateMatch) {
        const year = Number(dateMatch[1]);
        const month = Number(dateMatch[2]);
        const day = Number(dateMatch[3]);
        if (!Number.isNaN(year) && !Number.isNaN(month) && !Number.isNaN(day)) {
          return new Date(year, month - 1, day);
        }
      }

      const d = new Date(value);
      if (Number.isNaN(d.getTime())) return null;
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    if (typeof value === 'number') {
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) return null;
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    return null;
  };

  const getLocalDateKey = (value) => {
    const d = parseDateValue(value);
    if (!d) return null;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parseDateKeyLocal = (dateKey) => {
    if (typeof dateKey !== 'string') return null;
    const [year, month, day] = dateKey.split('-').map(Number);
    if (!year || !month || !day) return null;
    const localDate = new Date(year, month - 1, day);
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  };

  const formatDateHeader = (dateKey) => {
    const dateObj = parseDateKeyLocal(dateKey);
    if (!dateObj) return dateKey;
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = String(dateObj.getFullYear()).slice(-2);
    return `${day}.${month}.${year}`;
  };

  const getAppointmentDateTime = (appointmentDate, startTime) => {
    const dateKey = getLocalDateKey(appointmentDate);
    const base = parseDateKeyLocal(dateKey);
    if (!base) return null;

    if (typeof startTime === 'string') {
      const [h, m] = startTime.split(':').map(Number);
      if (Number.isInteger(h) && Number.isInteger(m)) {
        base.setHours(h, m, 0, 0);
      }
    }

    return base;
  };

  const formatSlotTime = (startTime) => {
    if (!startTime || typeof startTime !== 'string') return 'Time not set';
    const [h, m] = startTime.split(':').map(Number);
    if (!Number.isInteger(h) || !Number.isInteger(m)) return startTime;
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return '';
  };

  const deriveAlertStatusFromRecords = (records) => {
    if (!records || records.length === 0) {
      return { status: 'normal', label: 'Normal', latest: null };
    }

    const latest = records[0];
    const glucoseMonitoring = latest?.glucoseMonitoring || {};
    const readingAge = glucoseMonitoring?.age ?? latest?.patientAge;
    const glucoseLevel = getHighestGlucoseAlertLevel([
      latest?.vitalSigns?.glucose,
      glucoseMonitoring?.fastingPlasmaGlucose,
      glucoseMonitoring?.postprandialGlucose,
      glucoseMonitoring?.randomBloodGlucose,
      glucoseMonitoring?.ogttResult
    ], readingAge);

    const status = mapGlucoseAlertToDoctorPriority(glucoseLevel);

    return {
      status,
      label: status.charAt(0).toUpperCase() + status.slice(1),
      latest: {
        sugarLevel: latest?.vitalSigns?.glucose ?? glucoseMonitoring?.randomBloodGlucose,
        bloodPressure: latest?.vitalSigns?.bloodPressure,
        temperature: latest?.vitalSigns?.temperature,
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
    return null; // Time-based countdown no longer needed for restriction
  };

  // ✅ Update timer display every second
  useEffect(() => {
    const timerInterval = setInterval(() => {
      const newTimers = {};
      patients.forEach(pat => {
        if (pat.appointmentDate) {
          const appointmentDateTime = getAppointmentDateTime(pat.appointmentDate, pat.timeSlot?.startTime);
          newTimers[pat._id] = calculateCountdown(appointmentDateTime);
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
      setLabReports(recordResponse.data?.labReports || []);

      // Fetch appointments for this patient to get the active appointment ID for status update
      try {
        const appointmentsResponse = await api.get('/doctor/appointments');
        const patientAppointments = (appointmentsResponse.data || []).filter(a =>
          a && a.patientId?._id === patientId
        );
        const patientAppointment = patientAppointments
          .filter(a => ['pending', 'scheduled', 'in-progress'].includes(a.status))
          .sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate))[0]
          || patientAppointments[0];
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
      // Include pending and not-yet-completed appointments
      const statusAllowList = new Set(['pending', 'scheduled', 'in-progress', 'reviewed']);
      
      const appointmentsResponse = await api.get('/doctor/appointments');
      console.log('📋 Appointments Response:', appointmentsResponse.data);
      
      let appointmentsList = (appointmentsResponse.data || []).filter(a => {
        if (!a) {
          console.log('❌ Appointment is null/undefined');
          return false;
        }
        if (!a.patientId) {
          console.log('❌ Appointment missing patientId:', a._id);
          return false;
        }
        if (!statusAllowList.has(a.status)) {
          console.log(`⏭️ Skipping appointment ${a._id} with status: ${a.status}`);
          return false;
        }
        return true;
      });
      
      console.log(`✅ Found ${appointmentsList.length} valid appointments`);
      
      appointmentsList.sort((a, b) => {
        const dateA = getLocalDateKey(a.appointmentDate);
        const dateB = getLocalDateKey(b.appointmentDate);
        if (dateA !== dateB) {
          return dateB.localeCompare(dateA);
        }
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

      // Group patients by appointment date (YYYY-MM-DD)
      const grouped = {};
      appointmentsList.forEach(appointment => {
        if (!appointment.patientId) {
          console.log('⚠️ Skipping appointment with no patient data:', appointment._id);
          return;
        }
        const dateKey = getLocalDateKey(appointment.appointmentDate);
        if (!dateKey) {
          console.log('⚠️ Could not parse date for appointment:', appointment.appointmentDate);
          return;
        }
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push({
          ...appointment.patientId,
          appointmentId: appointment._id,
          appointmentDate: appointment.appointmentDate,
          timeSlot: appointment.timeSlot,
          reason: appointment.reason,
          appointmentStatus: appointment.status
        });
      });

      const sortedDates = Object.keys(grouped)
        .sort((a, b) => b.localeCompare(a));
      console.log('📅 Grouped appointment dates:', sortedDates);
      
      setGroupedPatients(grouped);
      setDates(sortedDates);
      
      // keep a flat list for other logic
      const flat = [];
      sortedDates.forEach(d => grouped[d]?.forEach(p => flat.push(p)));
      setPatients(flat);
      console.log(`👥 Total patients loaded: ${flat.length}`);

      const uniquePatientIds = [...new Set(flat.map((p) => p?._id).filter(Boolean))];
      const recordsByPatientEntries = await Promise.all(uniquePatientIds.map(async (id) => {
        try {
          const recordResponse = await api.get(`/doctor/patients/${id}/records`);
          return [id, recordResponse.data?.medicalRecords || []];
        } catch (recordError) {
          console.error(`Failed to fetch records for patient ${id}`, recordError);
          return [id, []];
        }
      }));
      setPatientRecordsByPatientId(Object.fromEntries(recordsByPatientEntries));
    } catch (error) {
      console.error('❌ Failed to fetch patients:', error);
      console.error('Error details:', error.response?.data || error.message);
      toast.error('Failed to fetch patients: ' + (error.response?.data?.message || error.message));
    } finally {
      // no-op
    }
  };

  const addMedicine = () => {
    setMedicines([...medicines, { name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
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

      // Ensure appointment review is completed after prescription issuance
      try {
        await api.patch(`/doctor/appointments/${patient?.appointmentId}/status`, {
          reviewed: true
        });
      } catch (error) {
        console.warn('Could not complete appointment review:', error);
      }

      toast.success('Prescription created successfully and sent to patient!');
      setMedicines([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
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

  const getHealthStatus = () => {
    return deriveAlertStatusFromRecords(patientRecords);
  };

  const getHealthStatusByPatientId = (id) => {
    const records = patientRecordsByPatientId[id] || [];
    return deriveAlertStatusFromRecords(records);
  };

  const filteredGrouped = {};
  dates.forEach((d) => {
    filteredGrouped[d] = (groupedPatients[d] || []).filter(pat => {
      const fullName = `${pat.userId?.firstName} ${pat.userId?.lastName}`.toLowerCase();
      return fullName.includes(searchTerm.toLowerCase());
    });
  });

  const visibleDates = dates.filter((d) => (filteredGrouped[d] || []).length > 0);

  const getLabReportValue = (report, key) => {
    const value = report?.tests?.[key]?.result;
    return value === 0 || value ? value : null;
  };

  const downloadLabReportDocument = async (fileUrl, fileName) => {
    if (!fileUrl) {
      toast.error('Lab report file is not available');
      return;
    }

    try {
      const response = await fetch(fileUrl);
      if (!response.ok) {
        throw new Error('Unable to fetch file');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName || 'lab-report';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      window.open(fileUrl, '_blank', 'noopener,noreferrer');
      toast.info('Opened report in new tab. If download does not start, use browser download.');
    }
  };

  const selectedPatientHealth = getHealthStatus();
  const selectedPatientAlertMeta = getAlertMeta(selectedPatientHealth.status);

  return (
    <div className="space-y-6 pb-12 w-full px-2 md:px-4 mt-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 text-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 mb-2">
              Prescription Management
            </h1>
            <p className="text-slate-500 font-medium">
              {patientId
                ? `Creating prescription for ${patient?.userId?.firstName} ${patient?.userId?.lastName}`
                : 'Select a patient or view history before prescribing'}
            </p>
          </div>

          {!patientId && (
            <div className="flex gap-4">
              <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4 min-w-[140px] text-center">
                <p className="text-blue-400 text-[10px] font-bold uppercase tracking-widest mb-1">Total Patients</p>
                <p className="text-3xl font-black text-blue-600">{patients.length}</p>
              </div>
              <div className="bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4 min-w-[140px] text-center">
                <p className="text-indigo-400 text-[10px] font-bold uppercase tracking-widest mb-1">Dates</p>
                <p className="text-3xl font-black text-indigo-600">{dates.length}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {!patientId && (
        <>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Search Patient by Name
            </label>
            <input
              type="text"
              placeholder="Enter patient name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-sm transition outline-none"
            />
          </div>

          {visibleDates.length > 0 ? (
            <div className="space-y-10">
              {visibleDates.map((d) => {
                const patientsForDate = filteredGrouped[d] || [];
                const dayName = formatDateHeader(d).split('.')[0]; // Simplification for day
                const dateLabel = formatDateHeader(d);

                return (
                  <div key={d} className="space-y-6">
                    {/* Date Header matching the Appointments layout */}
                    <div className="flex items-center gap-4 bg-indigo-50/50 p-4 rounded-[2rem] border border-indigo-100 overflow-hidden sticky top-6 z-20 backdrop-blur-sm">
                      <div className="bg-indigo-600 text-white w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black leading-tight shadow-lg">
                        <span className="text-[10px] uppercase font-bold">{dayName}</span>
                        <span className="text-lg font-black">{d.split('-')[2]}</span>
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-slate-900 tracking-tight">
                          {dateLabel}
                        </h3>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                          {patientsForDate.length} patient{patientsForDate.length !== 1 ? 's' : ''} to prescribe
                        </p>
                      </div>
                    </div>

                    {/* Vertical List Items */}
                    <div className="space-y-4 ml-6 lg:ml-12 border-l-4 border-slate-100 pl-6 lg:pl-10">
                      {patientsForDate.map((pat) => {
                        const healthStatus = getHealthStatusByPatientId(pat._id);
                        const alertMeta = getAlertMeta(healthStatus.status);
                        const fullName = `${pat.userId?.firstName} ${pat.userId?.lastName}`;
                        const age = pat.userId?.dateOfBirth
                          ? new Date().getFullYear() - new Date(pat.userId.dateOfBirth).getFullYear()
                          : 'N/A';

                        return (
                          <div
                            key={pat._id}
                            className="bg-white rounded-xl p-4 md:p-6 border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 relative group"
                          >
                            <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${alertMeta.badgeClasses}`}>
                              {alertMeta.label} Alert
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-black text-lg">
                                  {pat.userId?.firstName?.charAt(0)}
                                </div>
                                <div className="space-y-1">
                                  <h4 className="text-lg font-bold text-slate-900 leading-tight">
                                    {fullName}
                                  </h4>
                                  <div className="flex flex-wrap items-center gap-2 text-slate-500 font-medium text-xs">
                                    <span>Age: {age}</span>
                                    <span>•</span>
                                    <span>{pat.userId?.gender || 'N/A'}</span>
                                    <span>•</span>
                                    <span>{pat.userId?.phone || '+00 0000 0000'}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 md:flex md:flex-row gap-4 border-t border-slate-100 pt-4 sm:border-0 sm:pt-0">
                                <div className="space-y-1">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Time</p>
                                  <div className="flex items-center gap-1.5 text-slate-700 font-semibold text-sm whitespace-nowrap">
                                    <Clock size={14} className="text-indigo-500" />
                                    {pat.timeSlot?.startTime ? 'Booked' : 'TBD'}
                                  </div>
                                </div>

                                <div className="space-y-1 md:w-32 hidden lg:block">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Reason</p>
                                  <div className="text-slate-700 font-semibold text-sm line-clamp-1">
                                    {pat.reason || 'General'}
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Appt ID</p>
                                  <div className="text-slate-700 font-semibold text-sm uppercase">
                                    #{pat.appointmentId?.slice(-6)}
                                  </div>
                                </div>

                                <div className="col-span-2 flex items-center gap-2 mt-2 sm:mt-0">
                                  <button
                                    onClick={() => navigate(`/doctor/prescriptions/${pat._id}`)}
                                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors whitespace-nowrap"
                                  >
                                    Prescribe
                                  </button>
                                  <button
                                    onClick={() => navigate(`/doctor/patients-medical-records/${pat._id}`)}
                                    className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-colors whitespace-nowrap"
                                  >
                                    History
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : dates.length > 0 ? (
            <div className="text-center py-24 bg-white rounded-[3rem] border border-slate-100 shadow-sm mt-8">
              <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Search size={32} className="text-slate-300" />
              </div>
              <p className="text-slate-500 font-black uppercase tracking-tight text-xl">No matching patients</p>
              <p className="text-slate-400 text-sm mt-1 font-medium">Try a different name or clear the search</p>
            </div>
          ) : (
            <div className="text-center py-32 bg-white rounded-[3rem] border-4 border-dashed border-slate-100 mt-8">
              <div className="bg-slate-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
                <Calendar size={40} className="text-slate-200" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Schedule Empty</h3>
              <p className="text-slate-400 text-sm mt-2 font-medium italic">No pending appointments found for today onwards.</p>
            </div>
          )}
        </>
      )}

      {patientId && patient && (
        <>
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

          <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-sky-50 to-cyan-50 border-b border-sky-200">
              <h3 className="text-lg font-bold text-slate-900">Patient Lab Reports</h3>
              <p className="text-sm text-slate-600 mt-1">
                {labReports.length > 0
                  ? `${labReports.length} report(s) available for review`
                  : 'No structured lab reports available yet'}
              </p>
            </div>
            {labReports.length > 0 ? (
              <div className="p-4 md:p-6 grid grid-cols-1 xl:grid-cols-2 gap-4">
                {labReports.slice(0, 8).map((report, index) => (
                  <div key={report._id || `${report.reportId}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          {report.testType || 'Lab Report'}
                        </p>
                        <p className="text-sm font-extrabold text-slate-900 mt-1">
                          {report.labName || 'Unknown Lab'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {new Date(report.reportDate || report.sampleCollectedDate || Date.now()).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700 uppercase">
                        #{index + 1}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(getLabReportValue(report, 'fbs') || getLabReportValue(report, 'fbs') === 0) && (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                          <p className="text-slate-500 font-semibold">FBS</p>
                          <p className="text-slate-900 font-bold">{getLabReportValue(report, 'fbs')} mg/dL</p>
                        </div>
                      )}
                      {(getLabReportValue(report, 'ppbs') || getLabReportValue(report, 'ppbs') === 0) && (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                          <p className="text-slate-500 font-semibold">PPBS</p>
                          <p className="text-slate-900 font-bold">{getLabReportValue(report, 'ppbs')} mg/dL</p>
                        </div>
                      )}
                      {(getLabReportValue(report, 'rbs') || getLabReportValue(report, 'rbs') === 0) && (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                          <p className="text-slate-500 font-semibold">RBS</p>
                          <p className="text-slate-900 font-bold">{getLabReportValue(report, 'rbs')} mg/dL</p>
                        </div>
                      )}
                      {(getLabReportValue(report, 'hba1c') || getLabReportValue(report, 'hba1c') === 0) && (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                          <p className="text-slate-500 font-semibold">HbA1c</p>
                          <p className="text-slate-900 font-bold">{getLabReportValue(report, 'hba1c')} %</p>
                        </div>
                      )}
                    </div>

                    {report.notes && (
                      <p className="text-xs text-slate-600 mt-3 border-t border-slate-200 pt-3">
                        {report.notes}
                      </p>
                    )}

                    {Array.isArray(report.documents) && report.documents.length > 0 && (
                      <div className="mt-3 border-t border-slate-200 pt-3 space-y-2">
                        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Attached Reports
                        </p>
                        {report.documents.map((doc, docIndex) => (
                          <div
                            key={`${doc.fileUrl || doc.fileName || 'file'}-${docIndex}`}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 truncate">
                                {doc.fileName || `Lab Report ${docIndex + 1}`}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {doc.fileType || 'File'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => downloadLabReportDocument(doc.fileUrl, doc.fileName)}
                              className="shrink-0 px-3 py-1.5 rounded-md bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 transition"
                            >
                              Download
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-sm text-slate-500 bg-white">
                Lab report values will appear here once records are added for this patient.
              </div>
            )}
          </div>

          {selectedPatientHealth.status === 'high' && (
            <div className="bg-gradient-to-r from-red-50 to-red-100 border-l-4 border-red-600 p-6 rounded-xl shadow-md">
              <div className="flex items-start gap-3">
                <span className="text-3xl mt-1">🔴</span>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-red-900">High Glucose Alert</h3>
                  <p className="text-red-800 mt-1">Latest glucose readings are very high. Prioritize review before prescribing.</p>
                  <div className="mt-3 text-sm text-red-700 space-y-1 bg-white bg-opacity-50 p-3 rounded">
                    {selectedPatientHealth.latest.sugarLevel && <p>Sugar Level: {selectedPatientHealth.latest.sugarLevel} mg/dL (HIGH)</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {selectedPatientHealth.status === 'medium' && (
            <div className="bg-gradient-to-r from-yellow-50 to-orange-100 border-l-4 border-yellow-600 p-6 rounded-xl shadow-md">
              <div className="flex items-start gap-3">
                <span className="text-3xl mt-1">🟡</span>
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-yellow-900">Medium Glucose Alert</h3>
                  <p className="text-yellow-800 mt-1">Glucose readings are above normal range. Consider this before prescribing.</p>
                </div>
              </div>
            </div>
          )}

          {selectedPatientHealth.latest && (
            <div className={`rounded-xl p-6 shadow-md border-l-4 ${selectedPatientHealth.status === 'high' ? 'bg-red-50 border-l-red-600' :
              selectedPatientHealth.status === 'medium' ? 'bg-yellow-50 border-l-yellow-600' :
                'bg-green-50 border-l-green-600'
              }`}>
              <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                📊 Latest Lab Results
                <span className={`px-2 py-0.5 text-[10px] font-black uppercase rounded-full ${selectedPatientAlertMeta.badgeClasses}`}>
                  {selectedPatientAlertMeta.label} Alert
                </span>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {(selectedPatientHealth.latest.fastingPlasmaGlucose || selectedPatientHealth.latest.fastingPlasmaGlucose === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Fasting (Before Eating)</p>
                    <p className="text-xl font-bold text-gray-900">{selectedPatientHealth.latest.fastingPlasmaGlucose}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {(selectedPatientHealth.latest.postprandialGlucose || selectedPatientHealth.latest.postprandialGlucose === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Postprandial (After Eating)</p>
                    <p className="text-xl font-bold text-gray-900">{selectedPatientHealth.latest.postprandialGlucose}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {(selectedPatientHealth.latest.randomBloodGlucose || selectedPatientHealth.latest.randomBloodGlucose === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Random Blood Glucose</p>
                    <p className="text-xl font-bold text-gray-900">{selectedPatientHealth.latest.randomBloodGlucose}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {(selectedPatientHealth.latest.hba1c || selectedPatientHealth.latest.hba1c === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">HbA1c</p>
                    <p className="text-xl font-bold text-gray-900">{selectedPatientHealth.latest.hba1c}</p>
                    <p className="text-xs text-gray-600 mt-1">%</p>
                  </div>
                )}
                {(selectedPatientHealth.latest.serumInsulin || selectedPatientHealth.latest.serumInsulin === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Serum Insulin</p>
                    <p className="text-xl font-bold text-gray-900">{selectedPatientHealth.latest.serumInsulin}</p>
                    <p className="text-xs text-gray-600 mt-1">uIU/mL</p>
                  </div>
                )}
                {(selectedPatientHealth.latest.ogttResult || selectedPatientHealth.latest.ogttResult === 0) && (
                  <div className="bg-white p-4 rounded-lg shadow-sm">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">OGTT Result</p>
                    <p className="text-xl font-bold text-gray-900">{selectedPatientHealth.latest.ogttResult}</p>
                    <p className="text-xs text-gray-600 mt-1">mg/dL</p>
                  </div>
                )}
                {selectedPatientHealth.latest.symptoms && (
                  <div className="bg-white p-4 rounded-lg shadow-sm md:col-span-3">
                    <p className="text-xs text-gray-600 font-semibold uppercase mb-1">Symptoms</p>
                    <p className="text-sm font-bold text-gray-900">{selectedPatientHealth.latest.symptoms}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden mt-6">
            <div className="px-6 py-5 bg-gradient-to-r from-indigo-50 to-blue-50 border-b border-indigo-100">
              <h3 className="text-lg font-bold text-slate-900">Patient Medical History</h3>
              <p className="text-sm text-slate-600 mt-1">
                {patientRecords.length > 0
                  ? `${patientRecords.length} record(s) logged by doctor or patient`
                  : 'No previous medical records found'}
              </p>
            </div>
            {patientRecords.length > 0 ? (
              <div className="p-4 md:p-6 space-y-4">
                {patientRecords.slice(0, 5).map((record, index) => (
                  <div key={record._id || index} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {record.chiefComplaint || 'No chief complaint provided'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Visit Date: {new Date(record.visitDate || record.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-md ${record.doctorId ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700 animate-pulse'}`}>
                        {record.doctorId
                          ? (['pending doctor review', 'pending clinical review', 'glucose monitoring entry', 'reviewed'].includes((record.diagnosis || '').toLowerCase().trim())
                            ? 'Completed'
                            : (record.diagnosis || 'Completed'))
                          : 'Pending Review'
                        }
                      </span>
                    </div>
                    {record.notes && (
                      <p className="text-xs text-slate-600 mt-2 p-2 bg-white rounded border border-slate-200 italic">
                        {record.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-sm text-slate-500 bg-white">
                Patient medical records will appear here once added or submitted.
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate(`/doctor/patients-medical-records/${patientId}`)}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-xs font-bold hover:from-purple-700 hover:to-pink-700 transition shadow-md"
            >
              📋 View Full History
            </button>
            <button
              onClick={() => navigate('/doctor/appointments')}
              className="px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg text-xs font-bold hover:from-gray-700 hover:to-gray-800 transition shadow-md"
            >
              ← Back
            </button>
          </div>

          {prescriptions.length > 0 && (
            <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden">
              <div className="px-6 py-5 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-200">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  📜 Recent Prescriptions
                </h3>
                <p className="text-sm text-gray-600 mt-1">{prescriptions.length} previous prescription(s)</p>
              </div>
              <div className="space-y-4 p-6">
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
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-slate-800 tracking-tight">
                    Medications
                  </h3>
                  <button
                    type="button"
                    onClick={addMedicine}
                    className="inline-flex items-center px-4 py-1.5 bg-cyan-50 text-cyan-700 border border-cyan-200 text-sm font-semibold rounded-md hover:bg-cyan-100 hover:text-cyan-800 transition"
                  >
                    + Add Medicine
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

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-4">
                <h3 className="text-lg font-bold text-slate-800 tracking-tight">
                  Notes & Instructions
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-6 pb-2">
              <button
                type="button"
                onClick={() => navigate('/doctor/appointments')}
                className="px-6 py-2 bg-white border border-slate-300 text-slate-700 rounded-md text-sm font-bold hover:bg-slate-50 transition shadow-sm"
              >
                Go Back
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="reset"
                  onClick={() => {
                    setMedicines([{ name: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
                    setDiagnosis('');
                    setPrescriptionNotes('');
                  }}
                  className="px-6 py-2 bg-white border border-red-200 text-red-600 rounded-md text-sm font-bold hover:bg-red-50 transition shadow-sm"
                >
                  Clear Form
                </button>

                <button
                  type="submit"
                  disabled={submitting || medicines.every(med => !med.name.trim())}
                  className="px-6 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-md text-sm font-bold transition shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <span className="inline-block animate-spin">⏳</span> Processing...
                    </>
                  ) : (
                    'Create Prescription'
                  )}
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default DoctorPrescription;

