import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const BookAppointment = () => {
  const [doctors, setDoctors] = useState([]);
  const [formData, setFormData] = useState({
    doctorId: '',
    appointmentDate: '',
    appointmentTime: '',
    slotIndex: null,
    reason: ''
  });

  const availableTimeSlots = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'
  ];
  const [loading, setLoading] = useState(false);
  const [availability, setAvailability] = useState(null);
  const [fetchingDoctors, setFetchingDoctors] = useState(true);
  const [weeklySchedule, setWeeklySchedule] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    fetchDoctors();
  }, []);

  // Fetch weekly schedule when doctor is selected
  useEffect(() => {
    if (formData.doctorId) {
      fetchWeeklySchedule(formData.doctorId);
    }
  }, [formData.doctorId]);

  // Check availability whenever doctor or date changes
  useEffect(() => {
    const check = async () => {
      if (!formData.doctorId || !formData.appointmentDate) {
        setAvailability(null);
        return;
      }
      try {
        const resp = await api.get(`/patient/doctors/${formData.doctorId}/availability?date=${formData.appointmentDate}`);
        setAvailability(resp.data);
      } catch (err) {
        setAvailability(null);
      }
    };
    check();
  }, [formData.doctorId, formData.appointmentDate]);

  const fetchDoctors = async () => {
    try {
      const response = await api.get('/patient/doctors');
      setDoctors(response.data);
    } catch {
      toast.error('Failed to fetch doctors');
    } finally {
      setFetchingDoctors(false);
    }
  };

  const fetchWeeklySchedule = async (doctorId) => {
    try {
      const response = await api.get(`/patient/doctors/${doctorId}/weekly-schedule`);
      setWeeklySchedule(response.data);
    } catch (error) {
      console.error('Failed to fetch weekly schedule:', error);
      setWeeklySchedule(null);
    }
  };

  const handleSelectDay = (dateStr) => {
    setFormData({
      ...formData,
      appointmentDate: dateStr,
      appointmentTime: ''
    });
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.doctorId || !formData.appointmentDate || !formData.appointmentTime) {
        toast.error('Please fill in all required fields');
        setLoading(false);
        return;
      }

      // 🔒 calculate end time (30 mins later)
      const [h, m] = formData.appointmentTime.split(':').map(Number);
      const end = new Date(0, 0, 0, h, m + 30);
      const endTimeStr = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;

      // Map selected time to a discrete slotIndex based on ordered slotTimes
      const slotTimes = [
        '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
        '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'
      ];

      const slotIndex = slotTimes.indexOf(formData.appointmentTime);
      if (slotIndex === -1) {
        toast.error('Selected time is invalid for slot mapping');
        setLoading(false);
        return;
      }

      // ✅ IMPORTANT FIX: SEND DATE ONLY + slotIndex
      const appointmentData = {
        doctorId: formData.doctorId,
        appointmentDate: formData.appointmentDate, // 👈 YYYY-MM-DD
        timeSlot: {
          startTime: formData.appointmentTime,
          endTime: endTimeStr
        },
        slotIndex,
        reason: formData.reason
      };

      console.log('Sending appointment data:', appointmentData);

      // Pre-check availability client-side to show immediate feedback
      if (availability && availability.available === false) {
        toast.error(`Booking failed: doctor has reached the maximum appointments for ${formData.appointmentDate}`);
        setLoading(false);
        return;
      }

      await api.post('/patient/appointments', appointmentData);

      toast.success('Appointment booked successfully!');
      navigate('/patient/appointments');
    } catch (error) {
      console.error('Booking error:', error);
      toast.error(error.response?.data?.message || 'Failed to book appointment');
    } finally {
      setLoading(false);
    }
  };

  const getTomorrowDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  const formatLocalDate = (dateStr) => {
    if (!dateStr) return '';
    const [year, month, day] = dateStr.split('-').map(Number);
    if (!year || !month || !day) return dateStr;
    const localDate = new Date(year, month - 1, day);
    return localDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
  };

  if (fetchingDoctors) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading doctors...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Book Appointment
        </h1>
        <p className="text-gray-600">Schedule an appointment with a doctor</p>
      </div>

      <div className="max-w-2xl mx-auto">
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Doctor Selection */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <label className="block text-sm font-medium text-gray-700 mb-4">
                Select Doctor
              </label>

              <div className="space-y-3">
                {doctors.map((doctor) => (
                  <div
                    key={doctor._id}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${formData.doctorId === doctor._id
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-200 hover:border-gray-300'
                      }`}
                    onClick={() =>
                      setFormData({ ...formData, doctorId: doctor._id })
                    }
                  >
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="doctorId"
                        value={doctor._id}
                        checked={formData.doctorId === doctor._id}
                        onChange={handleChange}
                        className="h-4 w-4 text-indigo-600"
                      />
                      <div className="ml-3">
                        <p className="text-sm font-medium text-gray-900">
                          Dr. {doctor.userId?.firstName} {doctor.userId?.lastName}
                        </p>
                        <p className="text-sm text-gray-500">
                          {doctor.specialization} - {doctor.qualification}
                        </p>
                        <p className="text-sm text-gray-500">
                          Experience: {doctor.experience} years
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {doctors.length === 0 && (
                <p className="text-gray-500 text-center py-8">
                  No doctors available
                </p>
              )}
            </div>
          </div>

          {/* Weekly Schedule */}
          {formData.doctorId && weeklySchedule && (
            <div className="bg-white shadow rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  📅 Dr. {weeklySchedule.doctor.name} - Weekly Schedule
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  Select a day to book an appointment
                </p>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  {Object.entries(weeklySchedule.weeklySchedule).map(([day, data]) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleSelectDay(data.date)}
                      disabled={!data.schedule.isAvailable || data.availableSlots === 0}
                      className={`p-4 rounded-lg border-2 transition-colors text-center ${formData.appointmentDate === data.date
                          ? 'border-indigo-500 bg-indigo-50'
                          : !data.schedule.isAvailable || data.availableSlots === 0
                            ? 'border-gray-200 bg-gray-50 text-gray-400 opacity-50 cursor-not-allowed'
                            : 'border-gray-200 hover:border-indigo-200 hover:bg-indigo-50'
                        }`}
                    >
                      <p className="font-semibold text-sm text-gray-900">{day}</p>
                      <p className="text-xs text-gray-600 mt-1">{data.displayDate}</p>
                      {data.schedule.isAvailable ? (
                        <>
                          <p className="text-xs font-medium mt-2">
                            {data.schedule.startTime} - {data.schedule.endTime}
                          </p>
                          <p className={`text-sm font-bold mt-2 ${data.availableSlots > 2 ? 'text-green-600' :
                              data.availableSlots > 0 ? 'text-orange-600' :
                                'text-red-600'
                            }`}>
                            {data.availableSlots} slots
                          </p>
                        </>
                      ) : (
                        <p className="text-xs font-medium text-red-600 mt-2">Not Available</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Appointment Details</h3>

              {!weeklySchedule && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Date *
                    </label>
                    <input
                      type="date"
                      name="appointmentDate"
                      required
                      min={getTomorrowDate()}
                      className="mt-1 block w-full border border-gray-300 rounded-md"
                      value={formData.appointmentDate}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Time *
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {availableTimeSlots.map((time) => {
                        const isSelected = formData.appointmentTime === time;
                        return (
                          <button
                            key={time}
                            type="button"
                            onClick={() => setFormData({ ...formData, appointmentTime: time })}
                            className={`py-2 px-1 text-xs font-semibold rounded box-border border-2 transition-all ${isSelected
                                ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm scale-105'
                                : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300 hover:bg-indigo-50'
                              }`}
                          >
                            {new Date(`2000-01-01T${time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                          </button>
                        );
                      })}
                    </div>
                    {availability && (
                      <p className={`mt-4 text-sm ${availability.available ? 'text-green-600' : 'text-red-600'}`}>
                        {availability.available
                          ? `Slots remaining: ${availability.remainingSlots}/${availability.maxSlots}`
                          : `No available slots for ${formData.appointmentDate} (max ${availability.maxSlots})`}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {weeklySchedule && formData.appointmentDate && (
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-3">
                    Selected Date: <span className="font-bold text-indigo-600">
                      {formatLocalDate(formData.appointmentDate)}
                    </span>
                  </p>
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Select Time Slot *
                  </label>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mt-2">
                    {availableTimeSlots.map((time) => {
                      const isSelected = formData.appointmentTime === time;
                      // Display all slots. If API returned slots, we could disable unavailable ones here in the future
                      return (
                        <button
                          key={time}
                          type="button"
                          onClick={() => setFormData({ ...formData, appointmentTime: time })}
                          className={`py-2 px-3 text-sm font-medium rounded-md border-2 transition-all ${isSelected
                              ? 'border-indigo-600 bg-indigo-600 text-white shadow-md transform scale-105'
                              : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300 hover:bg-indigo-50'
                            }`}
                        >
                          {new Date(`2000-01-01T${time}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                        </button>
                      );
                    })}
                  </div>

                  {availability && (
                    <p className={`mt-4 text-sm font-medium flex items-center gap-2 ${availability.available ? 'text-green-600' : 'text-red-600'}`}>
                      {availability.available
                        ? <><span>✓</span> Slots available: {availability.remainingSlots}/{availability.maxSlots}</>
                        : <><span>✗</span> No available slots for this date</>}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700">
                  Reason for Visit *
                </label>
                <textarea
                  name="reason"
                  required
                  rows={3}
                  className="mt-1 block w-full border border-gray-300 rounded-md"
                  value={formData.reason}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || !formData.doctorId}
              className="px-6 py-3 text-white bg-indigo-600 rounded-md disabled:opacity-50"
            >
              {loading ? 'Booking...' : 'Book Appointment'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default BookAppointment;
