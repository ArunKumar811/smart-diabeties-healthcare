import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const DoctorSchedule = () => {
  const [schedule, setSchedule] = useState([
    { day: 'Monday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Tuesday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Wednesday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Thursday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Friday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Saturday', startTime: '10:00', endTime: '14:00', isAvailable: true },
    { day: 'Sunday', startTime: '', endTime: '', isAvailable: false }
  ]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [weeklySchedule, setWeeklySchedule] = useState(null);
  const [activeTab, setActiveTab] = useState('schedule');

  useEffect(() => {
    fetchSchedule();
    fetchWeeklyAppointments();
  }, []);

  const fetchSchedule = async () => {
    try {
      const response = await api.get('/doctor/profile');
      if (response.data.schedule && Array.isArray(response.data.schedule)) {
        setSchedule(response.data.schedule);
      }
    } catch (error) {
      toast.error('Failed to fetch schedule');
    } finally {
      setLoading(false);
    }
  };

  const fetchWeeklyAppointments = async () => {
    try {
      const response = await api.get('/doctor/weekly-schedule');
      setWeeklySchedule(response.data);
    } catch (error) {
      console.error('Failed to fetch weekly appointments:', error);
    }
  };

  const handleScheduleChange = (index, field, value) => {
    const updatedSchedule = schedule.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );
    setSchedule(updatedSchedule);
  };

  const toggleDayAvailability = (index) => {
    const updatedSchedule = schedule.map((item, i) =>
      i === index ? { ...item, isAvailable: !item.isAvailable } : item
    );
    setSchedule(updatedSchedule);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      await api.put('/doctor/schedule', { schedule });
      toast.success('Schedule updated successfully');
    } catch (error) {
      toast.error('Failed to update schedule');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading schedule...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Doctor Schedule & Availability
        </h1>
        <p className="text-gray-600">
          Set your working hours, view appointments, and manage your weekly schedule
        </p>
      </div>

      {/* Schedule Tab */}
      {activeTab === 'schedule' && (
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Info Banner */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-blue-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 5v8a2 2 0 01-2 2h-5l-5 4v-4H4a2 2 0 01-2-2V5a2 2 0 012-2h12a2 2 0 012 2zm-11-1a1 1 0 11-2 0 1 1 0 012 0z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-blue-700">
                  Your schedule determines when patients can book appointments. Update your availability and view your weekly appointments below.
                </p>
              </div>
            </div>
          </div>

          {/* Schedule Table */}
          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-6">
                Weekly Schedule
              </h3>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Day
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Available
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Start Time
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        End Time
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {schedule.map((item, index) => (
                      <tr key={index} className={item.isAvailable ? 'hover:bg-gray-50' : 'bg-gray-50'}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {item.day}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleDayAvailability(index)}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${item.isAvailable ? 'bg-indigo-600' : 'bg-gray-200'
                              }`}
                            aria-pressed={item.isAvailable}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition ease-in-out ${item.isAvailable ? 'translate-x-5' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="time"
                            disabled={!item.isAvailable}
                            value={item.startTime}
                            onChange={(e) => handleScheduleChange(index, 'startTime', e.target.value)}
                            className={`block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm ${!item.isAvailable ? 'bg-gray-100 cursor-not-allowed' : ''
                              }`}
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="time"
                            disabled={!item.isAvailable}
                            value={item.endTime}
                            onChange={(e) => handleScheduleChange(index, 'endTime', e.target.value)}
                            className={`block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm ${!item.isAvailable ? 'bg-gray-100 cursor-not-allowed' : ''
                              }`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Schedule Tips */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-green-900 mb-2">Best Practices</h4>
              <ul className="text-sm text-green-800 space-y-1">
                <li>• Set realistic working hours</li>
                <li>• Include break times if needed</li>
                <li>• Consider patient travel time</li>
                <li>• Update schedule in advance</li>
              </ul>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-yellow-900 mb-2">Important Notes</h4>
              <ul className="text-sm text-yellow-800 space-y-1">
                <li>• Toggle to enable/disable a day</li>
                <li>• Disabled days won't show in booking</li>
                <li>• Changes apply immediately</li>
                <li>• Save your changes below</li>
              </ul>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white shadow rounded-lg p-4">
            <h4 className="text-sm font-semibold text-gray-900 mb-4">Quick Actions</h4>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const newSchedule = schedule.map(item => ({
                    ...item,
                    isAvailable: true,
                    startTime: '09:00',
                    endTime: '17:00'
                  }));
                  setSchedule(newSchedule);
                }}
                className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                Set All Days Available (9-5)
              </button>
              <button
                type="button"
                onClick={() => {
                  const newSchedule = schedule.map((item, idx) => ({
                    ...item,
                    isAvailable: idx < 5
                  }));
                  setSchedule(newSchedule);
                }}
                className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
              >
                Weekdays Only
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving Schedule...' : 'Save Schedule'}
            </button>
          </div>
        </form>
      )}

      {/* Appointments Tab */}
      {activeTab === 'appointments' && (
        <div className="space-y-6">
          {weeklySchedule ? (
            <>
              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                <p className="text-sm text-indigo-700">
                  Week Starting: <span className="font-bold">
                    {new Date(weeklySchedule.weekStartDate).toLocaleDateString('en-US', {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </span>
                </p>
              </div>

              {Object.entries(weeklySchedule.weeklySchedule).map(([day, data]) => (
                <div key={day} className="bg-white shadow rounded-lg overflow-hidden">
                  <div className="px-4 py-5 sm:p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {day}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {data.displayDate}
                        </p>
                      </div>
                      <div className="text-right">
                        {data.schedule.isAvailable ? (
                          <>
                            <p className="text-sm font-medium text-gray-600">
                              Booked Day
                            </p>
                            <p className={`text-lg font-bold ${data.availableSlots > 2 ? 'text-green-600' :
                                data.availableSlots > 0 ? 'text-orange-600' :
                                  'text-red-600'
                              }`}>
                              {data.totalAppointments}/{weeklySchedule.doctor.slotsPerDay} appointments
                            </p>
                            <p className="text-sm text-gray-500">
                              {data.availableSlots} available slots
                            </p>
                          </>
                        ) : (
                          <p className="text-sm font-medium text-red-600">Not Available</p>
                        )}
                      </div>
                    </div>

                    {/* Appointments List */}
                    {data.appointments && data.appointments.length > 0 ? (
                      <div className="space-y-3">
                        {data.appointments.map((apt) => (
                          <div key={apt._id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-gray-50">
                            <div>
                              <p className="font-medium text-gray-900">
                                {apt.patientId?.userId?.firstName} {apt.patientId?.userId?.lastName}
                              </p>
                              <p className="text-sm text-gray-600">
                                {new Date(apt.appointmentDate).toLocaleDateString()}
                              </p>
                              {apt.reason && (
                                <p className="text-xs text-gray-500 mt-1">
                                  Reason: {apt.reason}
                                </p>
                              )}
                            </div>
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${apt.status === 'completed' ? 'bg-green-100 text-green-800' :
                                apt.status === 'confirmed' ? 'bg-blue-100 text-blue-800' :
                                  apt.status === 'scheduled' ? 'bg-yellow-100 text-yellow-800' :
                                    'bg-gray-100 text-gray-800'
                              }`}>
                              {apt.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <p className="text-gray-500">No appointments scheduled for this day</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
              <p className="text-gray-600">Loading weekly appointments...</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DoctorSchedule;
