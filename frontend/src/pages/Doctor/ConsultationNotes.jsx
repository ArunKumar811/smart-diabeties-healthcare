import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const ConsultationNotes = () => {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const [appointment, setAppointment] = useState(null);
  const [notes, setNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAppointmentDetails();
  }, [appointmentId]);

  const fetchAppointmentDetails = async () => {
    try {
      const response = await api.get(`/doctor/appointments/${appointmentId}`);
      setAppointment(response.data);
      if (response.data.consultation) {
        setNotes(response.data.consultation.notes || '');
        setDiagnosis(response.data.consultation.diagnosis || '');
        setFollowUpInstructions(response.data.consultation.followUpInstructions || '');
      }
    } catch (error) {
      toast.error('Failed to fetch appointment details');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    if (!diagnosis.trim()) {
      toast.error('Diagnosis is required');
      return;
    }

    setSaving(true);
    try {
      await api.post(`/doctor/consultations/${appointmentId}`, {
        notes,
        diagnosis,
        followUpInstructions
      });
      toast.success('Consultation notes saved successfully');
      setTimeout(() => navigate('/doctor/appointments'), 1500);
    } catch (error) {
      toast.error('Failed to save consultation notes');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Consultation Notes</h1>
        <p className="text-gray-600 mt-1">
          {appointment?.patientId?.userId?.firstName} {appointment?.patientId?.userId?.lastName}
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white shadow rounded-lg p-6 space-y-6">
        {/* Diagnosis */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Diagnosis <span className="text-red-600">*</span>
          </label>
          <textarea
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="Enter patient diagnosis"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            rows="4"
            required
          />
        </div>

        {/* Consultation Notes */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Consultation Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Additional observations and notes from consultation"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            rows="4"
          />
        </div>

        {/* Follow-up Instructions */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Follow-up Instructions
          </label>
          <textarea
            value={followUpInstructions}
            onChange={(e) => setFollowUpInstructions(e.target.value)}
            placeholder="Instructions for patient follow-up and next steps"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            rows="4"
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-6 rounded font-medium disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Notes'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/doctor/appointments')}
            className="border border-gray-300 text-gray-700 py-2 px-6 rounded font-medium hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};

export default ConsultationNotes;
