import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import api from '../../services/api';
import { toast } from 'react-toastify';

const DoctorProfile = () => {
  const { user } = useContext(AuthContext);
  const [profile, setProfile] = useState({
    specialization: '',
    qualification: '',
    experience: '',
    licenseNumber: '',
    department: '',
    consultationFee: '',
    firstName: '',
    lastName: '',
    phone: '',
    email: ''
  });
  const [schedule, setSchedule] = useState([
    { day: 'Monday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Tuesday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Wednesday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Thursday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Friday', startTime: '09:00', endTime: '17:00', isAvailable: true },
    { day: 'Saturday', startTime: '10:00', endTime: '14:00', isAvailable: false },
    { day: 'Sunday', startTime: '', endTime: '', isAvailable: false }
  ]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signatureData, setSignatureData] = useState('');
  const [stampData, setStampData] = useState('');
  const [scheduleTab, setScheduleTab] = useState('profile');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await api.get('/doctor/profile');
      const doctorData = response.data;
      setProfile({
        specialization: doctorData.specialization || '',
        qualification: doctorData.qualification || '',
        experience: doctorData.experience || '',
        licenseNumber: doctorData.licenseNumber || '',
        department: doctorData.department || '',
        consultationFee: doctorData.consultationFee || '',
        firstName: doctorData.userId?.firstName || '',
        lastName: doctorData.userId?.lastName || '',
        phone: doctorData.userId?.phone || '',
        email: doctorData.userId?.email || ''
      });

      if (doctorData.signature) setSignatureData(doctorData.signature);
      if (doctorData.stampImage) setStampData(doctorData.stampImage);

      if (doctorData.schedule && Array.isArray(doctorData.schedule)) {
        setSchedule(doctorData.schedule);
      }
    } catch (error) {
      toast.error('Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  const handleFileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });

  const handleFileChange = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await handleFileToBase64(file);
      if (type === 'signature') setSignatureData(dataUrl);
      if (type === 'stamp') setStampData(dataUrl);
    } catch (err) {
      toast.error('Failed to read image file');
    }
  };

  const handleChange = (e) => {
    setProfile({
      ...profile,
      [e.target.name]: e.target.value
    });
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
      await api.put('/doctor/profile', {
        ...profile,
        schedule: schedule,
        signature: signatureData,
        stampImage: stampData
      });
      toast.success('Profile and schedule updated successfully');
    } catch (error) {
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Doctor Profile & Schedule
        </h1>
        <p className="text-gray-600">Update your professional information and availability</p>
      </div>

      {/* Tabs */}
      <div className="bg-white shadow rounded-lg">
        <div className="border-b border-gray-200">
          <div className="flex">
            <button
              onClick={() => setScheduleTab('profile')}
              className={`py-4 px-6 text-sm font-medium border-b-2 ${
                scheduleTab === 'profile'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Profile Information
            </button>
            <button
              onClick={() => setScheduleTab('schedule')}
              className={`py-4 px-6 text-sm font-medium border-b-2 ${
                scheduleTab === 'schedule'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Schedule & Availability
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Profile Tab */}
        {scheduleTab === 'profile' && (
          <>
            {/* Personal Information */}
            <div className="bg-white shadow rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  Personal Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      First Name
                    </label>
                    <input
                      type="text"
                      name="firstName"
                      required
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.firstName}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Last Name
                    </label>
                    <input
                      type="text"
                      name="lastName"
                      required
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.lastName}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Email
                    </label>
                    <input
                      type="email"
                      name="email"
                      required
                      disabled
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 bg-gray-100 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.email}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Phone
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.phone}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Professional Information */}
            <div className="bg-white shadow rounded-lg">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  Professional Information
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Specialization
                    </label>
                    <input
                      type="text"
                      name="specialization"
                      required
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.specialization}
                      onChange={handleChange}
                      placeholder="e.g., Cardiology"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Qualification
                    </label>
                    <input
                      type="text"
                      name="qualification"
                      required
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.qualification}
                      onChange={handleChange}
                      placeholder="e.g., MBBS, MD"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Experience (years)
                    </label>
                    <input
                      type="number"
                      name="experience"
                      required
                      min="0"
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.experience}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      License Number
                    </label>
                    <input
                      type="text"
                      name="licenseNumber"
                      required
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.licenseNumber}
                      onChange={handleChange}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Department
                    </label>
                    <input
                      type="text"
                      name="department"
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.department}
                      onChange={handleChange}
                      placeholder="e.g., Internal Medicine"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Consultation Fee ($)
                    </label>
                    <input
                      type="number"
                      name="consultationFee"
                      min="0"
                      step="0.01"
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                      value={profile.consultationFee}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Signature & Stamp Upload */}
            <div className="bg-white shadow rounded-lg mt-4">
              <div className="px-4 py-5 sm:p-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  Upload Signature & Hospital Stamp
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Doctor Signature (handwritten)</label>
                    <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'signature')} />
                    {signatureData && (
                      <div className="mt-3">
                        <p className="text-xs text-gray-600">Preview:</p>
                        <img src={signatureData} alt="signature" className="h-20 mt-2 border" />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Hospital Stamp / Seal</label>
                    <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, 'stamp')} />
                    {stampData && (
                      <div className="mt-3">
                        <p className="text-xs text-gray-600">Preview:</p>
                        <img src={stampData} alt="stamp" className="h-20 mt-2 border" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Schedule Tab */}
        {scheduleTab === 'schedule' && (
          <div className="bg-white shadow rounded-lg">
            <div className="px-4 py-5 sm:p-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                Work Schedule & Availability
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                Set your working hours and availability for each day of the week
              </p>
              
              <div className="space-y-4">
                {schedule.map((daySchedule, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-medium text-gray-900">
                        {daySchedule.day}
                      </h4>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={daySchedule.isAvailable}
                          onChange={() => toggleDayAvailability(index)}
                          className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm text-gray-600">
                          {daySchedule.isAvailable ? 'Available' : 'Not Available'}
                        </span>
                      </label>
                    </div>
                    
                    {daySchedule.isAvailable && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Start Time
                          </label>
                          <input
                            type="time"
                            value={daySchedule.startTime}
                            onChange={(e) => handleScheduleChange(index, 'startTime', e.target.value)}
                            className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            End Time
                          </label>
                          <input
                            type="time"
                            value={daySchedule.endTime}
                            onChange={(e) => handleScheduleChange(index, 'endTime', e.target.value)}
                            className="block w-full border border-gray-300 rounded-md shadow-sm px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DoctorProfile;