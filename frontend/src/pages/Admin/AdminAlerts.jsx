import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const AdminAlerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('critical'); // critical, warning, info, all

  useEffect(() => {
    fetchAlerts();
  }, [filter]);

  const fetchAlerts = async () => {
    try {
      const url = filter === 'all'
        ? '/admin/alerts'
        : `/admin/alerts?severity=${filter}`;
      const response = await api.get(url);
      setAlerts(response.data);
    } catch (error) {
      toast.error('Failed to fetch alerts');
    } finally {
      setLoading(false);
    }
  };

  const dismissAlert = async (alertId) => {
    try {
      await api.patch(`/admin/alerts/${alertId}/dismiss`);
      toast.success('Alert dismissed');
      fetchAlerts();
    } catch (error) {
      toast.error('Failed to dismiss alert');
    }
  };

  const markAsRead = async (alertId) => {
    try {
      await api.patch(`/admin/alerts/${alertId}/read`);
      fetchAlerts();
    } catch (error) {
      console.error('Failed to mark as read');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading alerts...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          🔔 System Alerts & Notifications
        </h1>
        <p className="text-gray-600">Critical alerts, warnings, and system notifications</p>
      </div>

      {/* Alert Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-red-100 border border-red-300 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-900">Critical Alerts</h3>
          <p className="text-2xl font-bold text-red-600">
            {alerts.filter(a => a.severity === 'critical').length}
          </p>
        </div>
        <div className="bg-yellow-100 border border-yellow-300 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-yellow-900">Warnings</h3>
          <p className="text-2xl font-bold text-yellow-600">
            {alerts.filter(a => a.severity === 'warning').length}
          </p>
        </div>
        <div className="bg-blue-100 border border-blue-300 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-blue-900">Info</h3>
          <p className="text-2xl font-bold text-blue-600">
            {alerts.filter(a => a.severity === 'info').length}
          </p>
        </div>
        <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-gray-900">Total</h3>
          <p className="text-2xl font-bold text-gray-600">
            {alerts.length}
          </p>
        </div>
      </div>

      {/* Filter Buttons */}
      <div className="flex flex-wrap gap-2">
        {['critical', 'warning', 'info', 'all'].map(severity => (
          <button
            key={severity}
            onClick={() => setFilter(severity)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === severity
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {severity === 'critical' && '🔴 Critical'}
            {severity === 'warning' && '🟡 Warnings'}
            {severity === 'info' && '🔵 Info'}
            {severity === 'all' && '📋 All'}
          </button>
        ))}
      </div>

      {/* Alerts List */}
      <div className="space-y-4">
        {alerts.length > 0 ? (
          alerts.map((alert) => (
            <div
              key={alert._id}
              className={`rounded-lg p-6 border-l-4 ${
                alert.severity === 'critical'
                  ? 'bg-red-50 border-red-500'
                  : alert.severity === 'warning'
                  ? 'bg-yellow-50 border-yellow-500'
                  : 'bg-blue-50 border-blue-500'
              }`}
              onClick={() => markAsRead(alert._id)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-2xl">
                      {alert.severity === 'critical' ? '🔴' : alert.severity === 'warning' ? '🟡' : '🔵'}
                    </span>
                    <h3 className={`text-lg font-bold ${
                      alert.severity === 'critical'
                        ? 'text-red-900'
                        : alert.severity === 'warning'
                        ? 'text-yellow-900'
                        : 'text-blue-900'
                    }`}>
                      {alert.title}
                    </h3>
                  </div>
                  <p className={`text-sm ${
                    alert.severity === 'critical'
                      ? 'text-red-800'
                      : alert.severity === 'warning'
                      ? 'text-yellow-800'
                      : 'text-blue-800'
                  }`}>
                    {alert.message}
                  </p>
                  {alert.details && (
                    <div className={`mt-2 text-xs ${
                      alert.severity === 'critical'
                        ? 'text-red-700'
                        : alert.severity === 'warning'
                        ? 'text-yellow-700'
                        : 'text-blue-700'
                    }`}>
                      <p><strong>Details:</strong> {alert.details}</p>
                    </div>
                  )}
                  <p className={`text-xs mt-2 ${
                    alert.severity === 'critical'
                      ? 'text-red-600'
                      : alert.severity === 'warning'
                      ? 'text-yellow-600'
                      : 'text-blue-600'
                  }`}>
                    {new Date(alert.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => dismissAlert(alert._id)}
                  className={`px-4 py-2 rounded font-semibold text-sm transition ${
                    alert.severity === 'critical'
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : alert.severity === 'warning'
                      ? 'bg-yellow-600 hover:bg-yellow-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  ✕ Dismiss
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12 bg-gray-50 rounded-lg">
            <p className="text-2xl mb-2">✓</p>
            <p className="text-gray-600 text-lg">No alerts found</p>
            <p className="text-gray-500 text-sm">All systems are running normally</p>
          </div>
        )}
      </div>

      {/* System Health Info */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-6">
        <h3 className="text-lg font-bold text-green-900 mb-3">✓ System Status</h3>
        <ul className="space-y-2 text-sm text-green-800">
          <li>✓ All databases connected</li>
          <li>✓ Email notifications active</li>
          <li>✓ SMS alerts enabled</li>
          <li>✓ Backup systems operational</li>
          <li>✓ Last backup: 2 hours ago</li>
        </ul>
      </div>
    </div>
  );
};

export default AdminAlerts;
