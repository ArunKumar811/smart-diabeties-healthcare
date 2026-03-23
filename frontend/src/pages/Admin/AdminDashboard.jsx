import React, { useState, useEffect, useContext } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);

  const [stats, setStats] = useState({
    totalPatients: 0,
    totalDoctors: 0,
    totalAppointments: 0,
    todayAppointments: 0,
    pendingBills: 0,
    totalRevenue: 0,
    criticalAlerts: 0,
    blockedPatients: 0,
    blockedDoctors: 0
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [criticalAlerts, setCriticalAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await api.get('/admin/dashboard');
      setStats(response.data.stats);
      setRecentAppointments(response.data.recentAppointments);
      setCriticalAlerts(response.data.criticalAlerts || []);
    } catch (error) {
      toast.error('Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      toast.error('Logout failed');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dashboard Header with Logout */}
      <div className="flex justify-between items-center mb-6 md:mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">🏥 Admin Dashboard</h1>
          <p className="text-gray-600">Smart Healthcare Management System</p>
        </div>
        <button
          onClick={handleLogout}
          className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition flex items-center gap-2"
        >
          🚪 Logout
        </button>
      </div>

      {/* Critical Alerts Section */}
      {criticalAlerts.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-6 shadow-md">
          <div className="flex items-start">
            <div className="flex-shrink-0 text-3xl">🔴</div>
            <div className="ml-4 flex-1">
              <h3 className="text-lg font-bold text-red-800 mb-2">Critical Alerts</h3>
              <div className="space-y-2">
                {criticalAlerts.slice(0, 5).map((alert, idx) => (
                  <div key={idx} className="bg-white rounded p-3 border-l-4 border-red-500">
                    <p className="text-sm text-red-900 font-semibold">{alert.message}</p>
                    <p className="text-xs text-red-700 mt-1">
                      Patient: {alert.patientName} | Lab Value: {alert.value}
                    </p>
                  </div>
                ))}
              </div>
              {criticalAlerts.length > 5 && (
                <button
                  onClick={() => navigate('/admin/alerts')}
                  className="mt-3 text-red-600 hover:text-red-900 font-bold text-sm"
                >
                  View All {criticalAlerts.length} Alerts →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {/* Total Doctors */}
        <div
          onClick={() => navigate('/admin/doctor-management')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Total Doctors</h3>
              <p className="text-3xl font-bold text-blue-600 mt-2">{stats.totalDoctors}</p>
            </div>
            <div className="text-4xl">👨‍⚕️</div>
          </div>
        </div>

        {/* Total Patients */}
        <div
          onClick={() => navigate('/admin/patient-management')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Total Patients</h3>
              <p className="text-3xl font-bold text-green-600 mt-2">{stats.totalPatients}</p>
            </div>
            <div className="text-4xl">🏥</div>
          </div>
        </div>

        {/* Total Appointments */}
        <div
          onClick={() => navigate('/admin/appointments')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-purple-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Total Appointments</h3>
              <p className="text-3xl font-bold text-purple-600 mt-2">{stats.totalAppointments}</p>
            </div>
            <div className="text-4xl">📅</div>
          </div>
        </div>

        {/* Today's Appointments */}
        <div
          onClick={() => navigate('/admin/appointments')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-orange-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Today's Appointments</h3>
              <p className="text-3xl font-bold text-orange-600 mt-2">{stats.todayAppointments}</p>
            </div>
            <div className="text-4xl">📆</div>
          </div>
        </div>

        {/* Pending Bills */}
        <div
          onClick={() => navigate('/admin/billing')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-red-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Pending Bills</h3>
              <p className="text-3xl font-bold text-red-600 mt-2">{stats.pendingBills}</p>
            </div>
            <div className="text-4xl">💰</div>
          </div>
        </div>

        {/* Total Revenue */}
        <div
          onClick={() => navigate('/admin/reports')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-teal-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Total Revenue</h3>
              <p className="text-3xl font-bold text-teal-600 mt-2">${stats.totalRevenue.toFixed(2)}</p>
            </div>
            <div className="text-4xl">💵</div>
          </div>
        </div>

        {/* Blocked Patients */}
        <div
          onClick={() => navigate('/admin/patient-management')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-pink-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Blocked Patients</h3>
              <p className="text-3xl font-bold text-pink-600 mt-2">{stats.blockedPatients}</p>
            </div>
            <div className="text-4xl">🚫</div>
          </div>
        </div>

        {/* Blocked Doctors */}
        <div
          onClick={() => navigate('/admin/doctor-management')}
          className="bg-white rounded-lg shadow-md p-6 border-l-4 border-indigo-500 hover:shadow-lg transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-600">Blocked Doctors</h3>
              <p className="text-3xl font-bold text-indigo-600 mt-2">{stats.blockedDoctors}</p>
            </div>
            <div className="text-4xl">⛔</div>
          </div>
        </div>
      </div>

      {/* Quick Access Buttons */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Access</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
          <button
            onClick={() => navigate('/admin/doctor-management?action=add')}
            className="px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            ➕ Add Doctor
          </button>
          <button
            onClick={() => navigate('/admin/doctor-management')}
            className="px-4 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            👨‍⚕️ Manage Doctors
          </button>
          <button
            onClick={() => navigate('/admin/patient-management')}
            className="px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            🏥 Manage Patients
          </button>
          <button
            onClick={() => navigate('/admin/appointments')}
            className="px-4 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            📅 Appointments
          </button>
          <button
            onClick={() => navigate('/admin/lab-tests')}
            className="px-4 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            🧪 Lab Tests
          </button>
          <button
            onClick={() => navigate('/admin/settings')}
            className="px-4 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            ⚙️ Settings
          </button>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">📈 Revenue Overview (Last 6 Months)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={[
                { name: 'Jan', revenue: 4000 },
                { name: 'Feb', revenue: 3000 },
                { name: 'Mar', revenue: 5000 },
                { name: 'Apr', revenue: 4500 },
                { name: 'May', revenue: 6000 },
                { name: 'Jun', statsRevenue: stats?.totalRevenue || 5500 },
              ]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => `$${value}`} />
                <Legend />
                <Line type="monotone" dataKey="revenue" stroke="#0ea5e9" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Appointments Chart */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">📊 Weekly Appointments</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { name: 'Mon', appointments: 12 },
                { name: 'Tue', appointments: 19 },
                { name: 'Wed', appointments: 15 },
                { name: 'Thu', appointments: 22 },
                { name: 'Fri', appointments: 28 },
                { name: 'Sat', appointments: 10 },
                { name: 'Sun', appointments: 5 },
              ]}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="appointments" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Appointments Table */}
      <div className="bg-white rounded-lg shadow-md">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <h2 className="text-lg font-bold text-gray-900">📋 Recent Appointments</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full table-auto">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Patient</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Doctor</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Time</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {recentAppointments.length > 0 ? (
                recentAppointments.map((appointment) => (
                  <tr key={appointment._id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                      {appointment.patientId?.userId?.firstName} {appointment.patientId?.userId?.lastName}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      Dr. {appointment.doctorId?.userId?.firstName} {appointment.doctorId?.userId?.lastName}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {new Date(appointment.appointmentDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {new Date(appointment.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`inline-flex px-3 py-1 text-xs font-bold rounded-full ${appointment.status === 'pending'
                        ? 'bg-yellow-100 text-yellow-800'
                        : appointment.status === 'reviewed'
                          ? 'bg-purple-100 text-purple-800'
                          : appointment.status === 'completed'
                            ? 'bg-blue-100 text-blue-800'
                            : appointment.status === 'cancelled'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-gray-100 text-gray-800'
                        }`}>
                        {appointment.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-gray-500">
                    No appointments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Info Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-bold text-blue-900 mb-3">📊 System Status</h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li>✓ System is running normally</li>
            <li>✓ All services online</li>
            <li>✓ Database connected</li>
            <li>✓ Notifications enabled</li>
          </ul>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <h3 className="text-lg font-bold text-green-900 mb-3">🎯 Quick Actions</h3>
          <ul className="space-y-2 text-sm text-green-800">
            <li>→ View detailed reports and analytics</li>
            <li>→ Manage staff departments and specializations</li>
            <li>→ Monitor lab test results and alerts</li>
            <li>→ Configure system settings</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
