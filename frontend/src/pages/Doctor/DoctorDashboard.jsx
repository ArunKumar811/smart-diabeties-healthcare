import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import api from '../../services/api';
import { toast } from 'react-toastify';

const DoctorDashboard = () => {
  const [stats, setStats] = useState({
    todayAppointments: 0,
    totalPatients: 0,
    upcomingAppointments: 0
  });
  const [todayAppointments, setTodayAppointments] = useState([]);
  const [criticalAlerts, setCriticalAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const { user } = useContext(AuthContext);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await api.get('/doctor/dashboard');
      setStats(response.data.stats);
      setTodayAppointments(response.data.todayAppointments || []);
      setCriticalAlerts(response.data.criticalAlerts || []);
    } catch (error) {
      toast.error('Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome, Dr. {user?.firstName} {user?.lastName}
        </h1>
        <p className="text-gray-600 text-sm mt-1">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Quick Stats - Compact */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
          <p className="text-gray-600 text-sm font-medium">Today's Appointments</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats.todayAppointments}</p>
        </div>
        <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
          <p className="text-gray-600 text-sm font-medium">Total Patients</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{stats.totalPatients}</p>
        </div>
        <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded">
          <p className="text-gray-600 text-sm font-medium">Upcoming Appointments</p>
          <p className="text-2xl font-bold text-yellow-600 mt-1">{stats.upcomingAppointments}</p>
        </div>
      </div>

      {/* Critical Lab Alerts */}
      {criticalAlerts.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-900 mb-3 flex items-center">
            <span className="w-3 h-3 bg-red-600 rounded-full mr-2"></span>
            Critical Lab Alerts
          </h3>
          <div className="space-y-2">
            {criticalAlerts.map((alert, idx) => (
              <div key={idx} className="text-sm text-red-800 bg-white rounded p-2 flex justify-between items-center">
                <span>{alert.patientName} - {alert.testName}: {alert.value}</span>
                <a href={`/doctor/patients-medical-records/${alert.patientId}`} className="text-red-600 font-semibold hover:underline">View</a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Today's Appointments */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Today's Appointments</h3>
          {todayAppointments.length > 0 ? (
            <div className="space-y-3">
              {todayAppointments.map((appointment) => (
                <div key={appointment._id} className="flex items-center justify-between p-3 border rounded">
                  <div>
                    <p className="font-medium text-gray-900">
                      {appointment.patientId?.userId?.firstName} {appointment.patientId?.userId?.lastName}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(appointment.appointmentDate).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded ${appointment.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                      appointment.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
                        appointment.status === 'completed' ? 'bg-gray-100 text-gray-800' :
                          'bg-gray-100 text-gray-700'
                    }`}>
                    {appointment.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No appointments today</p>
          )}
        </div>
      </div>

      {/* Quick Action Links */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <a href="/doctor/appointments" className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-3 rounded text-sm font-medium text-center">
          Appointments
        </a>
        <a href="/doctor/review-queue" className="bg-orange-600 hover:bg-orange-700 text-white py-2 px-3 rounded text-sm font-medium text-center">
          Review Queue
        </a>
        <a href="/doctor/schedule" className="bg-green-600 hover:bg-green-700 text-white py-2 px-3 rounded text-sm font-medium text-center">
          My Schedule
        </a>
        <a href="/doctor/patients-medical-records" className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-3 rounded text-sm font-medium text-center">
          Patient Records
        </a>
        <a href="/doctor/profile" className="bg-gray-600 hover:bg-gray-700 text-white py-2 px-3 rounded text-sm font-medium text-center">
          Profile
        </a>
      </div>
    </div>
  );
};

export default DoctorDashboard;
