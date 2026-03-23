import React, { useState, useEffect, useContext } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const DepartmentManagement = () => {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [doctors, setDoctors] = useState([]);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    head: '',
    totalBeds: 0,
    occupiedBeds: 0,
    officeLocation: ''
  });

  useEffect(() => {
    fetchDepartments();
    fetchDoctors();
  }, []);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/departments');
      setDepartments(response.data);
    } catch (error) {
      toast.error('Failed to fetch departments');
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await api.get('/admin/doctors');
      setDoctors(response.data);
    } catch (error) {
      console.error('Failed to fetch doctors');
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name.includes('Beds') ? parseInt(value) : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Department name is required');
      return;
    }

    try {
      if (editingId) {
        await api.patch(`/admin/departments/${editingId}`, formData);
        toast.success('✓ Department updated');
      } else {
        await api.post('/admin/departments', formData);
        toast.success('✓ Department created');
      }
      
      fetchDepartments();
      setShowForm(false);
      setEditingId(null);
      setFormData({
        name: '',
        description: '',
        head: '',
        totalBeds: 0,
        occupiedBeds: 0,
        officeLocation: ''
      });
    } catch (error) {
      toast.error(editingId ? 'Failed to update department' : 'Failed to create department');
    }
  };

  const handleEdit = (dept) => {
    setFormData(dept);
    setEditingId(dept.id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure? This cannot be undone.')) return;

    try {
      await api.delete(`/admin/departments/${id}`);
      toast.success('✓ Department deleted');
      fetchDepartments();
    } catch (error) {
      toast.error('Failed to delete department');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6 md:mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">🏥 Department Management</h1>
          <p className="text-gray-600">Manage hospital departments and specializations</p>
        </div>
        <button
          onClick={handleLogout}
          className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition flex items-center gap-2"
        >
          🚪 Logout
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-lg shadow-md">
          <p className="text-gray-700 text-sm font-semibold">Total Departments</p>
          <p className="text-3xl font-bold text-blue-600 mt-2">{departments.length}</p>
        </div>
        <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-lg shadow-md">
          <p className="text-gray-700 text-sm font-semibold">Active Departments</p>
          <p className="text-3xl font-bold text-green-600 mt-2">{departments.filter(d => d.head).length}</p>
        </div>
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-6 rounded-lg shadow-md">
          <p className="text-gray-700 text-sm font-semibold">Total Beds</p>
          <p className="text-3xl font-bold text-orange-600 mt-2">{departments.reduce((sum, d) => sum + (d.totalBeds || 0), 0)}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-lg shadow-md">
          <p className="text-gray-700 text-sm font-semibold">Occupied Beds</p>
          <p className="text-3xl font-bold text-purple-600 mt-2">{departments.reduce((sum, d) => sum + (d.occupiedBeds || 0), 0)}</p>
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            {editingId ? '✏️ Edit Department' : '➕ Add New Department'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Department Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g., Cardiology, Orthopedics"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Department Head (Doctor ID)
                </label>
                <select
                  name="head"
                  value={formData.head}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select a doctor</option>
                  {doctors.map(doc => (
                    <option key={doc.id} value={doc.id}>
                      Dr. {doc.firstName} {doc.lastName} ({doc.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Brief description of the department"
                  rows="3"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Total Beds
                </label>
                <input
                  type="number"
                  name="totalBeds"
                  value={formData.totalBeds}
                  onChange={handleInputChange}
                  min="0"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Occupied Beds
                </label>
                <input
                  type="number"
                  name="occupiedBeds"
                  value={formData.occupiedBeds}
                  onChange={handleInputChange}
                  min="0"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Office Location
                </label>
                <input
                  type="text"
                  name="officeLocation"
                  value={formData.officeLocation}
                  onChange={handleInputChange}
                  placeholder="e.g., Building A, 3rd Floor"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setFormData({
                    name: '',
                    description: '',
                    head: '',
                    totalBeds: 0,
                    occupiedBeds: 0,
                    officeLocation: ''
                  });
                }}
                className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition"
              >
                {editingId ? '✓ Update' : '✓ Create'} Department
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Departments List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <p className="text-gray-500">⏳ Loading departments...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {!showForm && (
            <button
              onClick={() => {
                setShowForm(true);
                setEditingId(null);
              }}
              className="w-full md:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition flex items-center justify-center gap-2"
            >
              ➕ Add New Department
            </button>
          )}

          {departments.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-12 text-center">
              <p className="text-gray-500 text-lg">No departments found. Create one to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {departments.map(dept => (
                <div key={dept.id} className="bg-white rounded-lg shadow-md p-6 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">🏥 {dept.name}</h3>
                      {dept.description && (
                        <p className="text-sm text-gray-600 mt-1">{dept.description}</p>
                      )}
                    </div>
                    <span className={`px-3 py-1 text-xs font-bold rounded ${
                      dept.head ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {dept.head ? '✓ Active' : '⚠️ No Head'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm py-2 border-y border-gray-200">
                    <div>
                      <p className="text-gray-600">Beds Available</p>
                      <p className="text-lg font-bold text-gray-900">
                        {(dept.totalBeds || 0) - (dept.occupiedBeds || 0)}/{dept.totalBeds || 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600">Occupancy Rate</p>
                      <p className="text-lg font-bold text-gray-900">
                        {dept.totalBeds ? Math.round(((dept.occupiedBeds || 0) / dept.totalBeds) * 100) : 0}%
                      </p>
                    </div>
                  </div>

                  {dept.officeLocation && (
                    <div className="text-sm text-gray-600">
                      📍 <span className="font-semibold">{dept.officeLocation}</span>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => handleEdit(dept)}
                      className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded font-semibold transition"
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => handleDelete(dept.id)}
                      className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded font-semibold transition"
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DepartmentManagement;
