import React, { useState, useEffect, useCallback, useRef } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import {
  Search, Calendar, Clock, User,
  AlertCircle, CheckCircle, XCircle,
  ChevronRight, Filter, MoreVertical,
  Activity, ArrowRight
} from 'lucide-react';
import {
  getHighestGlucoseAlertLevel,
  mapGlucoseAlertToDoctorPriority
} from '../../utils/glucoseAlerts';

const normalizeFilter = (value) => (value === 'review' ? 'needs_review' : value);
const REVIEW_QUEUE_STATUSES = ['pending', 'scheduled', 'in-progress'];
const FINAL_APPOINTMENT_STATUSES = ['completed', 'reviewed', 'cancelled', 'no-show'];

const FILTERS = [
  { key: 'all', label: 'All', icon: <Activity size={16} /> },
  { key: 'needs_review', label: 'Needs Review', icon: <Clock size={16} /> },
  { key: 'cancelled', label: 'Cancelled', icon: <XCircle size={16} /> }
];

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

const parseLocalDate = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    const dateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);
      if (!Number.isNaN(year) && !Number.isNaN(month) && !Number.isNaN(day)) {
        return new Date(year, month - 1, day);
      }
    }
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const formatLocalDate = (value, options = {}) => {
  const date = parseLocalDate(value);
  if (!date) return '';
  return date.toLocaleDateString('en-US', options);
};

const getLocalDateKey = (value) => {
  const date = parseLocalDate(value);
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getAppointmentStatus = (appointment) => String(appointment?.status || '').toLowerCase().trim();

const hasCompletionSignal = (appointment) => {
  const status = getAppointmentStatus(appointment);
  return FINAL_APPOINTMENT_STATUSES.includes(status)
    || Boolean(appointment?.reviewedAt)
    || Boolean(appointment?.appointmentEndTime)
    || Boolean(appointment?.prescription);
};

const isNeedsReviewAppointment = (appointment) => {
  const status = getAppointmentStatus(appointment);
  if (!REVIEW_QUEUE_STATUSES.includes(status)) return false;
  return !hasCompletionSignal(appointment);
};

const getDisplayStatusLabel = (appointment) => {
  if (hasCompletionSignal(appointment)) return 'Completed';
  return getAppointmentStatus(appointment) || 'pending';
};

const DoctorAppointments = ({ initialFilter = 'all' }) => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(normalizeFilter(initialFilter));
  const [searchTerm, setSearchTerm] = useState('');
  const [medicalRecords, setMedicalRecords] = useState({});
  const fetchedMedicalRecords = useRef(new Set());

  const fetchMedicalRecords = useCallback(async (patientId) => {
    if (!patientId || fetchedMedicalRecords.current.has(patientId)) return;
    fetchedMedicalRecords.current.add(patientId);
    try {
      const response = await api.get(`/doctor/patients/${patientId}/records`);
      setMedicalRecords(prev => ({ ...prev, [patientId]: response.data?.medicalRecords || [] }));
    } catch (error) {
      console.error('Failed to fetch medical records', error);
    }
  }, []);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/doctor/appointments`);
      setAppointments(response.data);
      response.data.forEach(appointment => {
        fetchMedicalRecords(appointment.patientId?._id);
      });
    } catch (error) {
      toast.error('Failed to fetch appointments');
    } finally {
      setLoading(false);
    }
  }, [fetchMedicalRecords]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  useEffect(() => {
    setFilter(normalizeFilter(initialFilter));
  }, [initialFilter]);

  const getHealthStatus = (patientId) => {
    const records = medicalRecords[patientId];
    if (!records || records.length === 0) return { status: 'normal', label: 'Normal' };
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
      label: status.charAt(0).toUpperCase() + status.slice(1)
    };
  };

  const matchesFilter = (appointment) => {
    if (filter === 'all') return true;
    if (filter === 'needs_review') return isNeedsReviewAppointment(appointment);
    return appointment.status === filter;
  };

  const isReviewQueue = filter === 'needs_review';

  const filteredAppointments = appointments.filter(matchesFilter).filter(appointment => {
    const fullName = `${appointment.patientId?.userId?.firstName} ${appointment.patientId?.userId?.lastName}`.toLowerCase();
    return fullName.includes(searchTerm.toLowerCase());
  }).sort((a, b) => {
    const dateA = new Date(a.appointmentDate);
    const dateB = new Date(b.appointmentDate);
    if (dateA.getTime() !== dateB.getTime()) {
      return dateA - dateB;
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

  const groupedAppointments = filteredAppointments.reduce((acc, appointment) => {
    const dateKey = getLocalDateKey(appointment.appointmentDate);
    if (!dateKey) return acc;
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(appointment);
    return acc;
  }, {});

  const sortedDateKeys = Object.keys(groupedAppointments).sort((a, b) => new Date(a) - new Date(b));

  const stats = {
    total: appointments.length,
    needsReview: appointments.filter(isNeedsReviewAppointment).length,
    cancelled: appointments.filter(a => a.status === 'cancelled').length
  };

  const pageTitle = filter === 'needs_review' ? 'Review Queue' : 'My Appointments';
  const pageSubtitle = "Manage your patient appointments and prescriptions";

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium animate-pulse">Loading medical schedule...</p>
      </div>
    );
  }

  return (
    <div className="max-w-full mx-auto pb-20 space-y-8 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight leading-none mb-3">
            {pageTitle}
          </h1>
          <p className="text-slate-500 font-medium text-lg italic">
            {pageSubtitle}
          </p>
        </div>
      </div>

      {/* Control Area */}
      <div className="bg-white/70 backdrop-blur-md sticky top-0 z-30 py-4 px-4 border-b border-slate-100 space-y-4">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Internal Search */}
          <div className="relative flex-1 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors" size={20} />
            <input
              type="text"
              placeholder="Search by patient name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-100 outline-none transition-all font-medium text-slate-700"
            />
          </div>

          {/* Type Filters */}
          <div className="flex bg-slate-100 p-1 rounded-2xl overflow-x-auto no-scrollbar">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${filter === f.key
                  ? 'bg-indigo-600 text-white shadow-lg'
                  : 'text-slate-500 hover:text-slate-700'
                  }`}
              >
                {f.icon}
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: 'Total', value: stats.total, color: 'slate' },
            { label: 'Needs Review', value: stats.needsReview, color: 'amber' },
            { label: 'Cancelled', value: stats.cancelled, color: 'rose' }
          ].map((s, idx) => (
            <div key={idx} className={`bg-white border border-${s.color}-100 rounded-3xl p-4 shadow-sm relative overflow-hidden group`}>
              <div className={`absolute top-0 left-0 w-1 h-full bg-${s.color}-500 opacity-30 group-hover:opacity-100 transition-opacity`}></div>
              <p className={`text-${s.color}-500 text-[10px] font-black uppercase tracking-widest mb-1`}>{s.label}</p>
              <p className="text-2xl font-black text-slate-900">{s.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Vertical Scrolling Feed */}
      <div className="px-4 space-y-10">
        {sortedDateKeys.length > 0 ? (
          sortedDateKeys.map((dateKey) => (
            <div key={dateKey} className="space-y-4">
              {/* Date Header */}
              <div className="flex items-center gap-4 bg-indigo-50/50 p-4 rounded-[2rem] border border-indigo-100 overflow-hidden sticky top-32 z-20 backdrop-blur-sm">
                <div className="bg-indigo-600 text-white w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black leading-tight shadow-lg rotate-3 group-hover:rotate-0 transition-transform">
                  <span className="text-[10px] uppercase">{formatLocalDate(dateKey, { weekday: 'short' })}</span>
                  <span className="text-lg">{formatLocalDate(dateKey, { day: 'numeric' })}</span>
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">
                    {formatLocalDate(dateKey, { month: 'long', day: 'numeric', year: 'numeric' })}
                  </h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    {groupedAppointments[dateKey].length} booked patient{groupedAppointments[dateKey].length !== 1 ? 's' : ''} • Slot order by time
                  </p>
                  {groupedAppointments[dateKey].length >= 10 && (
                    <p className="text-xs font-semibold text-rose-600 mt-1">
                      Day is fully booked: {groupedAppointments[dateKey].length}/10 slots
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4 ml-6 lg:ml-12 border-l-4 border-slate-100 pl-6 lg:pl-10">
                {isReviewQueue ? (
                  <div className="space-y-3">
                    {groupedAppointments[dateKey].map((apt, index) => {
                      const health = getHealthStatus(apt.patientId?._id);
                      const healthAlertMeta = getAlertMeta(health.status);
                      const fullName = `${apt.patientId?.userId?.firstName} ${apt.patientId?.userId?.lastName}`;
                      const age = apt.patientId?.userId?.dateOfBirth
                        ? new Date().getFullYear() - new Date(apt.patientId.userId.dateOfBirth).getFullYear()
                        : 'N/A';

                      return (
                        <div
                          key={apt._id}
                          className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                        >
                          <div className="space-y-2 sm:space-y-0">
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="text-slate-900 font-black text-lg">{fullName}</div>
                              <span className="text-xs text-slate-500 uppercase tracking-widest">Age {age}</span>
                              <span className="text-xs text-slate-500 uppercase tracking-widest">Slot {index + 1}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                              <span>{formatLocalDate(apt.appointmentDate, { month: 'short', day: 'numeric' })}</span>
                              <span>•</span>
                              <span>{apt.reason || 'General consultation'}</span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded ${healthAlertMeta.badgeClasses}`}>
                              {healthAlertMeta.label} Alert
                            </span>
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 border border-slate-200 px-3 py-1 rounded">
                              {getDisplayStatusLabel(apt)}
                            </span>
                            <button
                              onClick={() => navigate(`/doctor/patients-medical-records/${apt.patientId?._id}?appointmentId=${apt._id}`)}
                              className="px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-slate-700 transition"
                            >
                              View History
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedAppointments[dateKey].map((apt, index) => {
                      const health = getHealthStatus(apt.patientId?._id);
                      const healthAlertMeta = getAlertMeta(health.status);
                      const fullName = `${apt.patientId?.userId?.firstName} ${apt.patientId?.userId?.lastName}`;
                      const age = apt.patientId?.userId?.dateOfBirth
                        ? new Date().getFullYear() - new Date(apt.patientId.userId.dateOfBirth).getFullYear()
                        : 'N/A';

                      return (
                        <div
                          key={apt._id}
                          className="bg-white rounded-xl p-4 md:p-6 border border-slate-200 shadow-sm hover:shadow-md transition-all duration-300 relative group"
                        >
                          <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter ${healthAlertMeta.badgeClasses}`}>
                            {healthAlertMeta.label} Alert
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-black text-lg">
                                {apt.patientId?.userId?.firstName?.charAt(0)}
                              </div>
                              <div className="space-y-1">
                                <h4 className="text-lg font-bold text-slate-900 leading-tight">
                                  {fullName}
                                </h4>
                                <div className="flex flex-wrap items-center gap-2 text-slate-500 font-medium text-xs">
                                  <span>Age: {age}</span>
                                  <span>•</span>
                                  <span>{apt.patientId?.userId?.gender || 'N/A'}</span>
                                  <span>•</span>
                                  <span>{apt.patientId?.userId?.phone || '+00 0000 0000'}</span>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 md:flex md:flex-row gap-4 border-t border-slate-100 pt-4 sm:border-0 sm:pt-0">
                              <div className="space-y-1 md:w-28 hidden lg:block">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date & Time</p>
                                <div className="text-slate-700 font-semibold text-sm whitespace-nowrap">
                                  {formatLocalDate(apt.appointmentDate, { month: 'short', day: 'numeric' })}
                                </div>
                              </div>

                              <div className="space-y-1 md:w-32 hidden lg:block">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Reason</p>
                                <div className="text-slate-700 font-semibold text-sm line-clamp-1">
                                  {apt.reason || 'General checkup'}
                                </div>
                              </div>

                              <div className="space-y-1">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</p>
                                <div className="flex items-center gap-2 capitalize">
                                  <div className={`w-2 h-2 rounded-full ${isNeedsReviewAppointment(apt) ? 'bg-amber-500 animate-pulse' :
                                    hasCompletionSignal(apt) ? 'bg-indigo-500' : 'bg-slate-400'
                                    }`}></div>
                                  <span className="text-slate-700 font-bold text-sm">
                                    {getDisplayStatusLabel(apt)}
                                  </span>
                                </div>
                              </div>

                              <div className="col-span-2 flex items-center justify-end mt-2 sm:mt-0">
                                <button
                                  onClick={() => navigate(`/doctor/patients-medical-records/${apt.patientId?._id}?appointmentId=${apt._id}`)}
                                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors whitespace-nowrap"
                                >
                                  View Details
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-32 bg-white rounded-[3rem] border-4 border-dashed border-slate-100">
            <div className="bg-slate-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Calendar size={40} className="text-slate-200" />
            </div>
            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">No Records Found</h3>
            <p className="text-slate-400 font-medium">Try adjusting your filters or search term.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorAppointments;
