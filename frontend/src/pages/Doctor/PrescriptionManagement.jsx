import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const PrescriptionManagement = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const [appointment, setAppointment] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [newPrescription, setNewPrescription] = useState({
    medication: '',
    dosage: '',
    duration: '',
    instructions: '',
    quantity: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const fetchPrescriptions = useCallback(async () => {
    try {
      const response = await api.get(`/doctor/appointments/${appointmentId}/prescriptions`);
      setAppointment(response.data.appointment);
      setPrescriptions(response.data.prescriptions || []);
    } catch (error) {
      toast.error('Failed to fetch prescriptions');
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);

  useEffect(() => {
    if (appointmentId) {
      fetchPrescriptions();
    }
  }, [appointmentId, fetchPrescriptions]);

  const handleAddPrescription = async (e) => {
    e.preventDefault();

    if (!newPrescription.medication || !newPrescription.dosage || !newPrescription.duration) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/doctor/prescriptions/${editingId}`, newPrescription);
        toast.success('Prescription updated successfully');
      } else {
        await api.post(`/doctor/appointments/${appointmentId}/prescriptions`, {
          ...newPrescription,
          appointmentId
        });
        toast.success('Prescription added successfully');
      }
      fetchPrescriptions();
      setNewPrescription({
        medication: '',
        dosage: '',
        duration: '',
        instructions: '',
        quantity: ''
      });
      setEditingId(null);
    } catch (error) {
      toast.error(editingId ? 'Failed to update prescription' : 'Failed to add prescription');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (prescription) => {
    setEditingId(prescription._id);
    setNewPrescription({
      medication: prescription.medication,
      dosage: prescription.dosage,
      duration: prescription.duration,
      instructions: prescription.instructions || '',
      quantity: prescription.quantity || ''
    });
  };

  const handleCancel = () => {
    setEditingId(null);
    setNewPrescription({
      medication: '',
      dosage: '',
      duration: '',
      instructions: '',
      quantity: ''
    });
  };

  const handleDelete = async (prescriptionId) => {
    if (!window.confirm('Are you sure you want to delete this prescription?')) return;

    try {
      await api.delete(`/doctor/prescriptions/${prescriptionId}`);
      toast.success('Prescription deleted');
      fetchPrescriptions();
    } catch (error) {
      toast.error('Failed to delete prescription');
    }
  };

  const downloadPrescription = async (prescriptionId) => {
    try {
      const response = await api.get(`/doctor/prescriptions/${prescriptionId}/download`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `prescription_${prescriptionId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentElement.removeChild(link);
    } catch (error) {
      toast.error('Failed to download prescription');
    }
  };

  const sendPrescriptionToPatient = async (prescriptionId) => {
    try {
      await api.post(`/doctor/prescriptions/${prescriptionId}/send`, {
        appointmentId
      });
      toast.success('Prescription sent to patient');
      fetchPrescriptions();
    } catch (error) {
      toast.error('Failed to send prescription');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Prescription Management</h1>
          <p className="text-gray-600 mt-1">
            {appointment?.patientId?.userId?.firstName} {appointment?.patientId?.userId?.lastName}
          </p>
        </div>
        <button
          onClick={() => navigate('/doctor/appointments')}
          className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
        >
          ← Back
        </button>
      </div>

      {/* Add/Edit Prescription Form */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          {editingId ? 'Edit Prescription' : 'Create New Prescription'}
        </h2>
        <form onSubmit={handleAddPrescription} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Medication <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={newPrescription.medication}
                onChange={(e) => setNewPrescription({ ...newPrescription, medication: e.target.value })}
                placeholder="e.g., Paracetamol"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Dosage <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={newPrescription.dosage}
                onChange={(e) => setNewPrescription({ ...newPrescription, dosage: e.target.value })}
                placeholder="e.g., 500mg"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Duration <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={newPrescription.duration}
                onChange={(e) => setNewPrescription({ ...newPrescription, duration: e.target.value })}
                placeholder="e.g., 5 days"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quantity
              </label>
              <input
                type="number"
                value={newPrescription.quantity}
                onChange={(e) => setNewPrescription({ ...newPrescription, quantity: e.target.value })}
                placeholder="e.g., 10"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Instructions
            </label>
            <textarea
              value={newPrescription.instructions}
              onChange={(e) => setNewPrescription({ ...newPrescription, instructions: e.target.value })}
              placeholder="Special instructions for patient"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              rows="2"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-6 rounded font-medium disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update' : 'Add'} Prescription
            </button>
            {editingId && (
              <button
                type="button"
                onClick={handleCancel}
                className="border border-gray-300 text-gray-700 py-2 px-6 rounded font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Prescriptions List */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Prescriptions ({prescriptions.length})</h2>
        {prescriptions.length > 0 ? (
          <div className="space-y-4">
            {prescriptions.map((prescription) => (
              <div key={prescription._id} className="border rounded-lg p-4 hover:bg-gray-50">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">{prescription.medication}</h3>
                    <p className="text-sm text-gray-600">
                      {prescription.dosage} • {prescription.duration}
                      {prescription.quantity && ` • Qty: ${prescription.quantity}`}
                    </p>
                    {prescription.instructions && (
                      <p className="text-sm text-gray-700 mt-2">{prescription.instructions}</p>
                    )}
                    {prescription.sentAt && (
                      <p className="text-xs text-green-600 mt-2">✓ Sent to patient on {new Date(prescription.sentAt).toLocaleDateString()}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => downloadPrescription(prescription._id)}
                      className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
                      title="Download PDF"
                    >
                      ⬇️ Download
                    </button>
                    {!prescription.sentAt && (
                      <button
                        onClick={() => sendPrescriptionToPatient(prescription._id)}
                        className="text-green-600 hover:text-green-700 text-sm font-medium"
                        title="Send to patient"
                      >
                        📤 Send
                      </button>
                    )}
                    <button
                      onClick={() => handleEdit(prescription)}
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => handleDelete(prescription._id)}
                      className="text-red-600 hover:text-red-700 text-sm font-medium"
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No prescriptions added yet</p>
        )}
      </div>
    </div>
  );
};

export default PrescriptionManagement;
