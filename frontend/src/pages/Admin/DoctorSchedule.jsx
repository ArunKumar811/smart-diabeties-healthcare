import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const DoctorSchedule = () => {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [scheduleData, setScheduleData] = useState({
    day: 'Monday',
    startTime: '09:00',
    endTime: '17:00',
    isAvailable: true
  });
  const [error, setError] = useState(null);

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const fetchDoctors = useCallback(async () => {
    try {
      setError(null);
      const response = await api.get('/admin/doctors');
      setDoctors(response.data);
      if (response.data.length > 0) {
        setSelectedDoctor(response.data[0]);
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to fetch doctors';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const handleDoctorChange = (e) => {
    const doctor = doctors.find(d => d._id === e.target.value);
    setSelectedDoctor(doctor);
    setError(null);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setScheduleData({
      ...scheduleData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const validateScheduleData = () => {
    if (!selectedDoctor) {
      toast.error('Please select a doctor');
      return false;
    }

    if (!scheduleData.day || !scheduleData.startTime || !scheduleData.endTime) {
      toast.error('Please fill all required fields');
      return false;
    }

    // Check if the same day schedule already exists
    const dayExists = selectedDoctor.schedule?.some(
      s => s.day === scheduleData.day
    );
    
    if (dayExists) {
      toast.error(`Schedule for ${scheduleData.day} already exists. Remove it first.`);
      return false;
    }

    // Validate time format
    const startTime = new Date(`2000-01-01 ${scheduleData.startTime}`);
    const endTime = new Date(`2000-01-01 ${scheduleData.endTime}`);

    if (startTime >= endTime) {
      toast.error('Start time must be before end time');
      return false;
    }

    return true;
  };

  const handleAddSchedule = async (e) => {
    e.preventDefault();

    if (!validateScheduleData()) {
      return;
    }

    try {
      const updatedSchedule = [
        ...(selectedDoctor.schedule || []),
        scheduleData
      ];

      const response = await api.put(`/admin/doctors/${selectedDoctor._id}`, {
        schedule: updatedSchedule
      });

      toast.success('Schedule added successfully');
      setShowModal(false);
      setScheduleData({
        day: 'Monday',
        startTime: '09:00',
        endTime: '17:00',
        isAvailable: true
      });
      
      // Update the selected doctor with the new data
      setSelectedDoctor(response.data.doctor);
      fetchDoctors();
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to add schedule';
      toast.error(errorMessage);
    }
  };

  const handleRemoveSchedule = async (index) => {
    if (!selectedDoctor) return;

    if (window.confirm('Are you sure you want to remove this schedule?')) {
      try {
        const updatedSchedule = selectedDoctor.schedule.filter((_, i) => i !== index);
        const response = await api.put(`/admin/doctors/${selectedDoctor._id}`, {
          schedule: updatedSchedule
        });

        toast.success('Schedule removed successfully');
        setSelectedDoctor(response.data.doctor);
        fetchDoctors();
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to remove schedule');
      }
    }
  };

  const handleToggleAvailability = async (index) => {
    if (!selectedDoctor) return;

    try {
      const updatedSchedule = selectedDoctor.schedule.map((item, i) => 
        i === index ? { ...item, isAvailable: !item.isAvailable } : item
      );
      
      const response = await api.put(`/admin/doctors/${selectedDoctor._id}`, {
        schedule: updatedSchedule
      });

      toast.success('Availability updated successfully');
      setSelectedDoctor(response.data.doctor);
      fetchDoctors();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update availability');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading doctors...</div>
      </div>
    );
  }

  if (doctors.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="text-xl font-semibold text-gray-700 mb-2">No doctors found</div>
          <p className="text-gray-500">Please add doctors first before managing schedules</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 md:mb-8">
        <div className="mb-4 sm:mb-0">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Doctor Schedule Management</h1>
          <p className="text-gray-600">Manage doctor availability and time slots</p>
        </div>
        <button
          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 flex items-center space-x-2"
          onClick={() => {
            setError(null);
            setShowModal(true);
          }}
        >
          <span>+</span>
          <span>Add Schedule</span>
        </button>
      </div>

      {/* Doctor Selection */}
      <div className="bg-white rounded-lg shadow-md p-4 md:p-6 border border-gray-200">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Doctor *
          </label>
          <select
            value={selectedDoctor?._id || ''}
            onChange={handleDoctorChange}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
          >
            <option value="">Choose a doctor</option>
            {doctors.map(doctor => (
              <option key={doctor._id} value={doctor._id}>
                Dr. {doctor.userId?.firstName} {doctor.userId?.lastName} - {doctor.specialization}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Current Schedules */}
      {selectedDoctor && (
        <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-200">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              Schedule for Dr. {selectedDoctor.userId?.firstName} {selectedDoctor.userId?.lastName}
            </h2>
            <p className="text-sm text-gray-600 mt-1">{selectedDoctor.specialization} - {selectedDoctor.department}</p>
          </div>

          {selectedDoctor.schedule && selectedDoctor.schedule.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Day
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Start Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      End Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {selectedDoctor.schedule.map((schedule, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {schedule.day}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {schedule.startTime}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {schedule.endTime}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => handleToggleAvailability(index)}
                          className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full transition-colors ${
                            schedule.isAvailable
                              ? 'bg-green-100 text-green-800 hover:bg-green-200'
                              : 'bg-red-100 text-red-800 hover:bg-red-200'
                          }`}
                        >
                          {schedule.isAvailable ? 'Available' : 'Unavailable'}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleRemoveSchedule(index)}
                          className="text-red-600 hover:text-red-900 bg-red-50 hover:bg-red-100 px-3 py-1 rounded-md transition-colors"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <p>No schedules set for this doctor</p>
              <p className="text-sm mt-1">Click "Add Schedule" to create one</p>
            </div>
          )}
        </div>
      )}

      {/* Add Schedule Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Add Schedule for Doctor
              </h3>
              <form onSubmit={handleAddSchedule} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Doctor *
                  </label>
                  <select
                    value={selectedDoctor?._id || ''}
                    onChange={handleDoctorChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                  >
                    <option value="">Choose a doctor</option>
                    {doctors.map(doctor => (
                      <option key={doctor._id} value={doctor._id}>
                        Dr. {doctor.userId?.firstName} {doctor.userId?.lastName} - {doctor.specialization}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Day *
                    </label>
                    <select
                      name="day"
                      value={scheduleData.day}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    >
                      {days.map(day => (
                        <option key={day} value={day}>{day}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Start Time *
                    </label>
                    <input
                      type="time"
                      name="startTime"
                      value={scheduleData.startTime}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      End Time *
                    </label>
                    <input
                      type="time"
                      name="endTime"
                      value={scheduleData.endTime}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    name="isAvailable"
                    checked={scheduleData.isAvailable}
                    onChange={handleInputChange}
                    className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
                  />
                  <label className="ml-2 block text-sm text-gray-700">
                    Mark as Available
                  </label>
                </div>

                <div className="flex justify-end space-x-3 pt-4 border-t">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setScheduleData({
                        day: 'Monday',
                        startTime: '09:00',
                        endTime: '17:00',
                        isAvailable: true
                      });
                    }}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                  >
                    Add Schedule
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorSchedule;
