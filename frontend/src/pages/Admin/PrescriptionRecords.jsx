import React, { useState, useEffect, useContext } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const PrescriptionRecords = () => {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [sortBy, setSortBy] = useState('recent');

  useEffect(() => {
    fetchPrescriptions();
  }, [filterStatus]);

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const endpoint = filterStatus === 'all' 
        ? '/admin/prescriptions'
        : `/admin/prescriptions?status=${filterStatus}`;
      const response = await api.get(endpoint);
      setPrescriptions(response.data);
    } catch (error) {
      toast.error('Failed to fetch prescriptions');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (prescriptionId) => {
    if (!window.confirm('Are you sure you want to revoke this prescription?')) return;

    try {
      await api.patch(`/admin/prescriptions/${prescriptionId}/revoke`);
      toast.success('✓ Prescription revoked');
      fetchPrescriptions();
    } catch (error) {
      toast.error('Failed to revoke prescription');
    }
  };

  const handleApprove = async (prescriptionId) => {
    try {
      await api.patch(`/admin/prescriptions/${prescriptionId}/approve`);
      toast.success('✓ Prescription approved');
      fetchPrescriptions();
    } catch (error) {
      toast.error('Failed to approve prescription');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const filteredPrescriptions = prescriptions.filter(p => {
    const searchStr = searchTerm.toLowerCase();
    return (
      p.patientName?.toLowerCase().includes(searchStr) ||
      p.doctorName?.toLowerCase().includes(searchStr) ||
      p.medicines?.some(m => m.name?.toLowerCase().includes(searchStr))
    );
  });

  const sortedPrescriptions = [...filteredPrescriptions].sort((a, b) => {
    if (sortBy === 'recent') {
      return new Date(b.createdAt) - new Date(a.createdAt);
    } else if (sortBy === 'oldest') {
      return new Date(a.createdAt) - new Date(b.createdAt);
    } else if (sortBy === 'patient') {
      return a.patientName?.localeCompare(b.patientName);
    }
    return 0;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'green';
      case 'completed': return 'blue';
      case 'expired': return 'gray';
      case 'revoked': return 'red';
      case 'pending': return 'yellow';
      default: return 'gray';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return '✓';
      case 'completed': return '✓✓';
      case 'expired': return '⏰';
      case 'revoked': return '✕';
      case 'pending': return '⏳';
      default: return '?';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6 md:mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">📋 Prescription Records</h1>
          <p className="text-gray-600">Complete prescription audit and management history</p>
        </div>
        <button
          onClick={handleLogout}
          className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition flex items-center gap-2"
        >
          🚪 Logout
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg shadow-md">
          <p className="text-gray-700 text-xs font-semibold">Total Prescriptions</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{prescriptions.length}</p>
        </div>
        <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-lg shadow-md">
          <p className="text-gray-700 text-xs font-semibold">Active</p>
          <p className="text-2xl font-bold text-green-600 mt-1">
            {prescriptions.filter(p => p.status === 'active').length}
          </p>
        </div>
        <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 p-4 rounded-lg shadow-md">
          <p className="text-gray-700 text-xs font-semibold">Pending</p>
          <p className="text-2xl font-bold text-yellow-600 mt-1">
            {prescriptions.filter(p => p.status === 'pending').length}
          </p>
        </div>
        <div className="bg-gradient-to-br from-red-50 to-red-100 p-4 rounded-lg shadow-md">
          <p className="text-gray-700 text-xs font-semibold">Revoked</p>
          <p className="text-2xl font-bold text-red-600 mt-1">
            {prescriptions.filter(p => p.status === 'revoked').length}
          </p>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg shadow-md">
          <p className="text-gray-700 text-xs font-semibold">Completed</p>
          <p className="text-2xl font-bold text-purple-600 mt-1">
            {prescriptions.filter(p => p.status === 'completed').length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-md p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {['all', 'active', 'pending', 'completed', 'revoked', 'expired'].map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-4 py-2 rounded-lg font-semibold text-sm transition ${
                filterStatus === status
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <input
              type="text"
              placeholder="Search by patient, doctor, or medicine..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="recent">Most Recent</option>
            <option value="oldest">Oldest First</option>
            <option value="patient">Patient Name</option>
          </select>
          <button
            onClick={() => {
              setSearchTerm('');
              setSortBy('recent');
              setFilterStatus('all');
            }}
            className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-900 rounded-lg font-semibold transition"
          >
            🔄 Reset Filters
          </button>
        </div>
      </div>

      {/* Prescriptions List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <p className="text-gray-500">⏳ Loading prescriptions...</p>
        </div>
      ) : sortedPrescriptions.length === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <p className="text-gray-500 text-lg">No prescriptions found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedPrescriptions.map(prescription => {
            const color = getStatusColor(prescription.status);
            const icon = getStatusIcon(prescription.status);
            const isExpanded = expandedId === prescription.id;

            return (
              <div
                key={prescription.id}
                className="bg-white rounded-lg shadow-md overflow-hidden border-l-4"
                style={{
                  borderLeftColor: {
                    green: '#22c55e',
                    blue: '#3b82f6',
                    yellow: '#eab308',
                    red: '#ef4444',
                    gray: '#9ca3af',
                    purple: '#a855f7'
                  }[color]
                }}
              >
                <div
                  onClick={() => setExpandedId(isExpanded ? null : prescription.id)}
                  className="p-4 cursor-pointer hover:bg-gray-50 transition"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-bold text-gray-900">👤 {prescription.patientName}</h3>
                        <span className={`px-2 py-1 text-xs font-bold rounded text-white bg-${color}-600`}>
                          {icon} {prescription.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2 text-sm text-gray-600">
                        <div>
                          👨‍⚕️ <span className="font-semibold">Dr. {prescription.doctorName}</span>
                        </div>
                        <div>
                          📅 <span className="font-semibold">{new Date(prescription.createdAt).toLocaleDateString()}</span>
                        </div>
                        <div>
                          💊 <span className="font-semibold">{prescription.medicines?.length || 0} medicines</span>
                        </div>
                      </div>
                    </div>
                    <span className="text-2xl ml-4">{isExpanded ? '▼' : '▶'}</span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-gray-200 p-4 bg-gray-50 space-y-4">
                    {/* Medicines */}
                    <div>
                      <h4 className="font-bold text-gray-900 mb-2">💊 Medicines</h4>
                      <div className="space-y-2">
                        {prescription.medicines?.map((med, idx) => (
                          <div key={idx} className="bg-white p-3 rounded border border-gray-200 text-sm">
                            <div className="font-semibold text-gray-900">{med.name}</div>
                            <div className="text-gray-600 mt-1">
                              <span>📊 {med.dosage} • </span>
                              <span>⏱️ {med.duration} • </span>
                              <span>📝 {med.instructions}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Notes */}
                    {prescription.notes && (
                      <div>
                        <h4 className="font-bold text-gray-900 mb-2">📝 Doctor Notes</h4>
                        <p className="text-gray-700 text-sm p-3 bg-white rounded border border-gray-200">
                          {prescription.notes}
                        </p>
                      </div>
                    )}

                    {/* Follow-up */}
                    {prescription.followUpDays && (
                      <div className="bg-blue-50 p-3 rounded border border-blue-200">
                        <p className="text-sm text-blue-900">
                          📅 <span className="font-semibold">Follow-up Required:</span> {prescription.followUpDays} days
                        </p>
                      </div>
                    )}

                    {/* Audit Info */}
                    <div className="bg-white p-3 rounded border border-gray-200 text-xs text-gray-600">
                      <p>Created: {new Date(prescription.createdAt).toLocaleString()}</p>
                      {prescription.updatedAt && (
                        <p>Last Updated: {new Date(prescription.updatedAt).toLocaleString()}</p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      {prescription.status === 'pending' && (
                        <button
                          onClick={() => handleApprove(prescription.id)}
                          className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded font-semibold transition"
                        >
                          ✓ Approve
                        </button>
                      )}
                      {(prescription.status === 'active' || prescription.status === 'pending') && (
                        <button
                          onClick={() => handleRevoke(prescription.id)}
                          className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded font-semibold transition"
                        >
                          ✕ Revoke
                        </button>
                      )}
                      <button
                        onClick={() => window.open(`/prescription/${prescription.id}/pdf`, '_blank')}
                        className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded font-semibold transition"
                      >
                        📥 Download
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="bg-white rounded-lg shadow-md p-4">
        <h3 className="font-bold text-gray-900 mb-3">Status Legend</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-green-600"></span>
            <span className="text-gray-700">Active</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-600"></span>
            <span className="text-gray-700">Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-blue-600"></span>
            <span className="text-gray-700">Completed</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-600"></span>
            <span className="text-gray-700">Revoked</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-gray-600"></span>
            <span className="text-gray-700">Expired</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrescriptionRecords;
