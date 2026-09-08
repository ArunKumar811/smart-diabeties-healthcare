import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const DEFAULT_TIMES = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'
];

const toMinutes = (t) => {
  const text = String(t || '').trim();
  if (!text) return null;

  const ampmMatch = text.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]);
    const minute = Number(ampmMatch[2]);
    const ampm = ampmMatch[3].toUpperCase();
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 1 || hour > 12 || minute < 0 || minute > 59) {
      return null;
    }
    if (ampm === 'AM') {
      if (hour === 12) hour = 0;
    } else if (hour !== 12) {
      hour += 12;
    }
    return hour * 60 + minute;
  }

  const hhmmMatch = text.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmmMatch) {
    const hour = Number(hhmmMatch[1]);
    const minute = Number(hhmmMatch[2]);
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return null;
    }
    return hour * 60 + minute;
  }

  return null;
};

const toTime = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

const parseYmdToLocalDate = (ymd) => {
  const text = String(ymd || '').trim();
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(text);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  date.setHours(0, 0, 0, 0);
  return date;
};

const buildSlots = (schedule, maxSlots) => {
  const limit = Number.isInteger(maxSlots) ? maxSlots : 10;
  const start = toMinutes(schedule?.startTime);
  const end = toMinutes(schedule?.endTime);

  if (start === null || end === null || end <= start) {
    return DEFAULT_TIMES.slice(0, limit).map((s, i) => ({
      index: i,
      startTime: s,
      endTime: i + 1 < DEFAULT_TIMES.length ? DEFAULT_TIMES[i + 1] : toTime(toMinutes(s) + 30)
    }));
  }

  const slots = [];
  let cur = start;
  while (cur + 30 <= end && slots.length < limit) {
    slots.push({ index: slots.length, startTime: toTime(cur), endTime: toTime(cur + 30) });
    cur += 30;
  }
  return slots;
};

const BookAppointment = () => {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState([]);
  const [weeklySchedule, setWeeklySchedule] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    doctorId: '',
    appointmentDate: '',
    reason: ''
  });

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const response = await api.get('/patient/doctors');
        setDoctors(response.data || []);
      } catch (error) {
        toast.error('Failed to fetch doctors');
      } finally {
        setLoadingDoctors(false);
      }
    };
    fetchDoctors();
  }, []);

  useEffect(() => {
    const fetchSchedule = async () => {
      if (!formData.doctorId) {
        setWeeklySchedule(null);
        return;
      }
      setLoadingSchedule(true);
      try {
        const response = await api.get(`/patient/doctors/${formData.doctorId}/weekly-schedule`);
        setWeeklySchedule(response.data);
      } catch (error) {
        setWeeklySchedule(null);
        toast.error('Failed to fetch doctor schedule');
      } finally {
        setLoadingSchedule(false);
      }
    };
    fetchSchedule();
  }, [formData.doctorId]);

  useEffect(() => {
    const fetchAvailability = async () => {
      if (!formData.doctorId || !formData.appointmentDate) {
        setAvailability(null);
        return;
      }
      setLoadingAvailability(true);
      try {
        const response = await api.get(`/patient/doctors/${formData.doctorId}/availability?date=${formData.appointmentDate}`);
        setAvailability(response.data);
      } catch (error) {
        setAvailability(null);
      } finally {
        setLoadingAvailability(false);
      }
    };
    fetchAvailability();
  }, [formData.doctorId, formData.appointmentDate]);

  const selectedDay = useMemo(() => {
    if (!weeklySchedule?.weeklySchedule || !formData.appointmentDate) return null;
    return Object.values(weeklySchedule.weeklySchedule).find((d) => d.date === formData.appointmentDate) || null;
  }, [weeklySchedule, formData.appointmentDate]);

  const selectedDateLabel = useMemo(() => {
    const parsed = parseYmdToLocalDate(formData.appointmentDate);
    if (!parsed) return formData.appointmentDate;
    return parsed.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }, [formData.appointmentDate]);

  const slots = useMemo(() => {
    if (!availability) return [];
    const generated = buildSlots(selectedDay?.schedule, availability.maxSlots);
    return generated.map((s) => {
      const bookedByIndex = Array.isArray(availability.bookedSlotIndexes) && availability.bookedSlotIndexes.includes(s.index);
      const bookedByTime = Array.isArray(availability.bookedTimeSlots) && availability.bookedTimeSlots.includes(s.startTime);
      return { ...s, booked: bookedByIndex || bookedByTime };
    });
  }, [availability, selectedDay]);

  const onDoctorChange = (e) => {
    const doctorId = e.target.value;
    setFormData({ doctorId, appointmentDate: '', reason: formData.reason });
    setAvailability(null);
  };

  const onSelectDay = (date) => {
    setFormData((prev) => ({ ...prev, appointmentDate: date }));
  };

  const firstAvailableSlot = useMemo(() => {
    if (!slots.length) return null;
    return slots.find((s) => !s.booked) || null;
  }, [slots]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.doctorId || !formData.appointmentDate || !formData.reason.trim()) {
      toast.error('Please fill all required fields');
      return;
    }
    if (!firstAvailableSlot) {
      toast.error('No slot available for selected day');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/patient/appointments', {
        doctorId: formData.doctorId,
        appointmentDate: formData.appointmentDate,
        reason: formData.reason.trim(),
        timeSlot: { startTime: firstAvailableSlot.startTime, endTime: firstAvailableSlot.endTime },
        slotIndex: firstAvailableSlot.index
      });
      toast.success('Appointment booked successfully');
      navigate('/patient/appointments');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to book appointment');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingDoctors) {
    return <div className="text-center py-12 text-slate-600">Loading doctors...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Book Appointment</h1>
        <p className="text-sm text-slate-600 mt-1">Select doctor and day. System auto-assigns next available time slot.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <label className="block text-sm font-medium text-slate-700 mb-2">Doctor</label>
          <select
            value={formData.doctorId}
            onChange={onDoctorChange}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          >
            <option value="">Select doctor</option>
            {doctors.map((d) => (
              <option key={d._id} value={d._id}>
                Dr. {d.userId?.firstName} {d.userId?.lastName} - {d.specialization || 'General'}
              </option>
            ))}
          </select>
        </div>

        {loadingSchedule && <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm text-slate-600">Loading doctor schedule...</div>}

        {weeklySchedule?.weeklySchedule && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Doctor Schedule</h2>
            <p className="text-sm text-slate-600 mt-1">{weeklySchedule.doctor?.name} | Slots/Day: {weeklySchedule.doctor?.slotsPerDay}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
              {Object.values(weeklySchedule.weeklySchedule).map((day) => {
                const disabled = !day.schedule?.isAvailable || day.availableSlots <= 0 || day.bookingClosedForDay;
                const selected = formData.appointmentDate === day.date;
                return (
                  <button
                    type="button"
                    key={day.date}
                    onClick={() => onSelectDay(day.date)}
                    disabled={disabled}
                    className={`text-left border rounded-lg p-4 ${selected
                        ? 'border-blue-600 bg-blue-50'
                        : disabled
                          ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                          : 'border-slate-200 hover:border-blue-300'
                      }`}
                  >
                    <p className="text-sm font-semibold">{day.displayDate}</p>
                    {day.schedule?.isAvailable ? (
                      <>
                        {day.bookingClosedForDay ? (
                          <p className="text-xs mt-1 font-medium text-rose-700">
                            Booking closed for today
                          </p>
                        ) : (
                          <p className="text-xs mt-1 font-medium text-emerald-700">Slots available: {day.availableSlots}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-xs mt-1 font-medium text-rose-700">No slots available</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {formData.appointmentDate && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Slot Assignment</h2>
            <p className="text-sm text-slate-600 mt-1">
              {selectedDateLabel}
            </p>

            {loadingAvailability ? (
              <p className="text-sm text-slate-600 mt-3">Checking availability...</p>
            ) : (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
                {firstAvailableSlot ? (
                  <p className="text-sm font-medium text-emerald-700">Slots available for selected day</p>
                ) : (
                  <p className="text-sm font-medium text-rose-700">No slots available for selected day</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <label className="block text-sm font-medium text-slate-700 mb-2">Reason for Visit</label>
          <textarea
            rows={4}
            value={formData.reason}
            onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Describe your symptoms or reason"
            required
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !formData.appointmentDate || !firstAvailableSlot}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 py-2.5 rounded-lg disabled:opacity-60"
          >
            {submitting ? 'Booking...' : 'Book Appointment'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookAppointment;
