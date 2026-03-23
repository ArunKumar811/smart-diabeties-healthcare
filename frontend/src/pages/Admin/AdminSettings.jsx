import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const AdminSettings = () => {
  const [settings, setSettings] = useState({
    timeSlotDuration: 30,
    maxAppointmentsPerDay: 20,
    cancellationDeadlineHours: 24,
    emailNotifications: true,
    smsNotifications: true,
    prescriptionExpiryDays: 30,
    labTestCriticalAlert: true,
    appointmentReminderHours: 24,
    systemName: 'Smart Healthcare System',
    supportEmail: 'support@healthcare.com',
    supportPhone: '+1-800-123-4567',
    timezone: 'UTC'
  });

  const [departments, setDepartments] = useState([
    { id: 1, name: 'Cardiology' },
    { id: 2, name: 'Orthopedics' },
    { id: 3, name: 'Pediatrics' },
    { id: 4, name: 'General Medicine' }
  ]);

  const [newDepartment, setNewDepartment] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('general');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await api.get('/admin/settings');
      setSettings(response.data);
      if (response.data.departments) {
        setDepartments(response.data.departments);
      }
    } catch (error) {
      console.error('Failed to fetch settings');
    }
  };

  const handleSettingChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const saveSettings = async () => {
    setLoading(true);
    try {
      await api.patch('/admin/settings', settings);
      toast.success('✓ Settings saved successfully');
    } catch (error) {
      toast.error('Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  const addDepartment = async () => {
    if (!newDepartment.trim()) {
      toast.error('Please enter department name');
      return;
    }

    try {
      const response = await api.post('/admin/departments', { name: newDepartment });
      setDepartments([...departments, response.data]);
      setNewDepartment('');
      toast.success('✓ Department added');
    } catch (error) {
      toast.error('Failed to add department');
    }
  };

  const removeDepartment = async (deptId) => {
    try {
      await api.delete(`/admin/departments/${deptId}`);
      setDepartments(departments.filter(d => d.id !== deptId));
      toast.success('✓ Department removed');
    } catch (error) {
      toast.error('Failed to remove department');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          ⚙️ System Settings
        </h1>
        <p className="text-gray-600">Configure system parameters and preferences</p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-lg shadow-md">
        {['general', 'notifications', 'departments', 'security'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-md font-semibold text-sm transition ${
              activeTab === tab
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {tab === 'general' && '📋 General'}
            {tab === 'notifications' && '🔔 Notifications'}
            {tab === 'departments' && '🏥 Departments'}
            {tab === 'security' && '🔒 Security'}
          </button>
        ))}
      </div>

      {/* General Settings */}
      {activeTab === 'general' && (
        <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
          <h2 className="text-xl font-bold text-gray-900">System Configuration</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                System Name
              </label>
              <input
                type="text"
                value={settings.systemName}
                onChange={(e) => handleSettingChange('systemName', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Time Zone
              </label>
              <select
                value={settings.timezone}
                onChange={(e) => handleSettingChange('timezone', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="UTC">UTC</option>
                <option value="EST">EST (US Eastern)</option>
                <option value="CST">CST (US Central)</option>
                <option value="PST">PST (US Pacific)</option>
                <option value="IST">IST (India)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Time Slot Duration (minutes)
              </label>
              <input
                type="number"
                min="15"
                max="120"
                value={settings.timeSlotDuration}
                onChange={(e) => handleSettingChange('timeSlotDuration', parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Max Appointments Per Day
              </label>
              <input
                type="number"
                min="5"
                max="100"
                value={settings.maxAppointmentsPerDay}
                onChange={(e) => handleSettingChange('maxAppointmentsPerDay', parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Cancellation Deadline (hours)
              </label>
              <input
                type="number"
                min="1"
                max="48"
                value={settings.cancellationDeadlineHours}
                onChange={(e) => handleSettingChange('cancellationDeadlineHours', parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Prescription Expiry (days)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={settings.prescriptionExpiryDays}
                onChange={(e) => handleSettingChange('prescriptionExpiryDays', parseInt(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Support Email
                </label>
                <input
                  type="email"
                  value={settings.supportEmail}
                  onChange={(e) => handleSettingChange('supportEmail', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Support Phone
                </label>
                <input
                  type="tel"
                  value={settings.supportPhone}
                  onChange={(e) => handleSettingChange('supportPhone', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Settings */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
          <h2 className="text-xl font-bold text-gray-900">Notification Settings</h2>

          <div className="space-y-4">
            <label className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.emailNotifications}
                onChange={(e) => handleSettingChange('emailNotifications', e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <div className="ml-4">
                <p className="text-sm font-semibold text-gray-900">Email Notifications</p>
                <p className="text-xs text-gray-600">Send email alerts for appointments, prescriptions, and critical events</p>
              </div>
            </label>

            <label className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.smsNotifications}
                onChange={(e) => handleSettingChange('smsNotifications', e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <div className="ml-4">
                <p className="text-sm font-semibold text-gray-900">SMS Notifications</p>
                <p className="text-xs text-gray-600">Send SMS alerts for urgent matters and reminders</p>
              </div>
            </label>

            <label className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.labTestCriticalAlert}
                onChange={(e) => handleSettingChange('labTestCriticalAlert', e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <div className="ml-4">
                <p className="text-sm font-semibold text-gray-900">Lab Test Critical Alerts</p>
                <p className="text-xs text-gray-600">Alert doctors and patients immediately for critical lab results</p>
              </div>
            </label>
          </div>

          <div className="border-t pt-6">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Appointment Reminder (hours before)
            </label>
            <input
              type="number"
              min="1"
              max="72"
              value={settings.appointmentReminderHours}
              onChange={(e) => handleSettingChange('appointmentReminderHours', parseInt(e.target.value))}
              className="w-full md:w-1/2 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      )}

      {/* Departments Management */}
      {activeTab === 'departments' && (
        <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
          <h2 className="text-xl font-bold text-gray-900">Manage Departments / Specializations</h2>

          <div className="flex gap-2">
            <input
              type="text"
              value={newDepartment}
              onChange={(e) => setNewDepartment(e.target.value)}
              placeholder="Enter department name (e.g., Neurology, Dermatology)"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={addDepartment}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition"
            >
              ➕ Add
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {departments.map(dept => (
              <div key={dept.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🏥</span>
                  <span className="font-semibold text-gray-900">{dept.name}</span>
                </div>
                <button
                  onClick={() => removeDepartment(dept.id)}
                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded font-semibold transition"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security Settings */}
      {activeTab === 'security' && (
        <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
          <h2 className="text-xl font-bold text-gray-900">Security Settings</h2>

          <div className="space-y-4">
            <div className="p-4 border border-gray-200 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-2">Session Management</h3>
              <p className="text-sm text-gray-600 mb-3">Auto-logout inactive users after 30 minutes</p>
              <button className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded font-semibold transition">
                Reset All Sessions
              </button>
            </div>

            <div className="p-4 border border-gray-200 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-2">Backup</h3>
              <p className="text-sm text-gray-600 mb-3">Last backup: 2 hours ago | Next: 8:00 PM</p>
              <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded font-semibold transition">
                Backup Now
              </button>
            </div>

            <div className="p-4 border border-gray-200 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-2">Data Encryption</h3>
              <p className="text-sm text-gray-600 mb-3">All data is encrypted using AES-256</p>
              <span className="inline-flex px-3 py-1 bg-green-100 text-green-800 text-xs font-bold rounded">
                ✓ Enabled
              </span>
            </div>

            <div className="p-4 border border-gray-200 rounded-lg">
              <h3 className="font-semibold text-gray-900 mb-2">Two-Factor Authentication</h3>
              <p className="text-sm text-gray-600 mb-3">2FA for admin accounts is recommended</p>
              <button className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded font-semibold transition">
                Enable 2FA
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Button */}
      {activeTab === 'general' || activeTab === 'notifications' ? (
        <div className="flex justify-end gap-3">
          <button
            onClick={fetchSettings}
            className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
          >
            Reset
          </button>
          <button
            onClick={saveSettings}
            disabled={loading}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50 transition"
          >
            {loading ? '⏳ Saving...' : '✓ Save Settings'}
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default AdminSettings;
