import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';

const AddPrescription = () => {
  const { patientId, appointmentId } = useParams();
  const navigate = useNavigate();
  
  const [patient, setPatient] = useState(null);
  const [appointment, setAppointment] = useState(null);
  const [medicines, setMedicines] = useState([{ name: '', dosage: '', duration: '', instructions: '' }]);
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [followUpDays, setFollowUpDays] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchData();
  }, [patientId, appointmentId]);

  const fetchData = async () => {
    try {
      if (patientId) {
        const patResponse = await api.get(`/doctor/patient/${patientId}`);
        setPatient(patResponse.data);
      }
      
      if (appointmentId) {
        const aptResponse = await api.get(`/doctor/appointments/${appointmentId}`);
        setAppointment(aptResponse.data);
      }
    } catch (error) {
      toast.error('Failed to load data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const addMedicine = () => {
    setMedicines([...medicines, { name: '', dosage: '', duration: '', instructions: '' }]);
  };

  const removeMedicine = (index) => {
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const updateMedicine = (index, field, value) => {
    const updatedMedicines = medicines.map((medicine, i) =>
      i === index ? { ...medicine, [field]: value } : medicine
    );
    setMedicines(updatedMedicines);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (medicines.every(med => !med.name.trim())) {
      toast.error('Please add at least one medicine');
      return;
    }

    setSubmitting(true);

    try {
      const prescriptionData = {
        patientId: patientId || appointment?.patientId?._id,
        appointmentId: appointmentId,
        medicines: medicines.filter(med => med.name.trim() !== ''),
        notes: prescriptionNotes,
        followUpDays: followUpDays ? parseInt(followUpDays) : null
      };

      const response = await api.post('/doctor/prescriptions', prescriptionData);
      
      toast.success('✓ Prescription created and sent to patient!');
      
      // Reset form
      setMedicines([{ name: '', dosage: '', duration: '', instructions: '' }]);
      setPrescriptionNotes('');
      setFollowUpDays('');

      // Redirect back or show success
      setTimeout(() => {
        if (appointmentId) {
          navigate(`/doctor/appointments`);
        } else {
          navigate(`/doctor/prescriptions/${patientId}`);
        }
      }, 1500);
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Failed to create prescription';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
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
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          📝 Add Prescription
        </h1>
        <p className="text-gray-600">Create and send prescription to patient</p>
      </div>

      {/* Patient Info Card (compact horizontal) */}
      {patient && (
        <div className="w-full bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-lg p-3 sm:p-4 flex items-center gap-4">
          <div className="flex-shrink-0 h-12 w-12 rounded-full bg-green-500 flex items-center justify-center text-white font-bold">
            {((patient.userId?.firstName || '')[0] || 'P') + ((patient.userId?.lastName || '')[0] || '')}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <div className="truncate">
                <p className="text-sm font-semibold text-gray-900 truncate">{patient.userId?.firstName} {patient.userId?.lastName}</p>
                <p className="text-xs text-gray-500 truncate">{patient.userId?.phone}</p>
              </div>
              <div className="text-right text-xs text-gray-500">
                <p className="font-semibold text-gray-900">{patient.bloodGroup || 'N/A'}</p>
              </div>
            </div>
            <div className="mt-2 flex gap-4 text-xs text-gray-600">
              <div>{patient.userId?.dateOfBirth ? `${new Date().getFullYear() - new Date(patient.userId.dateOfBirth).getFullYear()} yrs` : 'Age: N/A'}</div>
              <div>{patient.userId?.gender || 'Gender: N/A'}</div>
            </div>
          </div>
        </div>
      )}

      {/* Appointment Info Card (compact horizontal) */}
      {appointment && (
        <div className="w-full bg-gradient-to-r from-green-50 to-emerald-50 border border-green-100 rounded-lg p-3 sm:p-4 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-gray-600">Appointment</p>
            <p className="text-sm font-semibold text-gray-900 truncate">
              {new Date(appointment.appointmentDate).toLocaleDateString()} • {new Date(appointment.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="text-xs text-gray-500 truncate">{appointment.reason || 'Regular Checkup'}</p>
          </div>
          <div className="flex-shrink-0">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
              ✓ {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
            </span>
          </div>
        </div>
      )}

      {/* Prescription Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Medicines Section */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-5 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900">💊 Medicines</h2>
              <button
                type="button"
                onClick={addMedicine}
                className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
              >
                ➕ Add Medicine
              </button>
            </div>
          </div>

          <div className="px-6 py-5 space-y-4">
            {medicines.map((medicine, index) => (
              <div key={index} className="border-2 border-gray-200 rounded-lg p-5 bg-gray-50 hover:bg-gray-100 transition">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">💊 Medicine {index + 1}</h3>
                  {medicines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeMedicine(index)}
                      className="text-red-600 hover:text-red-900 text-sm font-bold hover:bg-red-50 px-3 py-1 rounded"
                    >
                      ✕ Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Medicine Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition"
                      value={medicine.name}
                      onChange={(e) => updateMedicine(index, 'name', e.target.value)}
                      placeholder="e.g., Paracetamol, Amoxicillin, Aspirin"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Dosage <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition"
                      value={medicine.dosage}
                      onChange={(e) => updateMedicine(index, 'dosage', e.target.value)}
                      placeholder="e.g., 500mg twice daily, 10ml every 8 hours"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Duration <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition"
                      value={medicine.duration}
                      onChange={(e) => updateMedicine(index, 'duration', e.target.value)}
                      placeholder="e.g., 7 days, 2 weeks, 1 month"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Special Instructions
                    </label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition"
                      value={medicine.instructions}
                      onChange={(e) => updateMedicine(index, 'instructions', e.target.value)}
                      placeholder="e.g., Take after meals, Avoid dairy, Don't mix with alcohol"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Additional Notes Section */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-5 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">📋 Additional Information</h2>
          </div>

          <div className="px-6 py-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                📝 Notes for Patient
              </label>
              <textarea
                value={prescriptionNotes}
                onChange={(e) => setPrescriptionNotes(e.target.value)}
                placeholder="e.g., Dietary recommendations, lifestyle changes, precautions, when to contact doctor, etc."
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition"
                rows="4"
              />
              <p className="text-xs text-gray-500 mt-2">These notes will be visible to the patient</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                📅 Follow-up Appointment (Days)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition"
                value={followUpDays}
                onChange={(e) => setFollowUpDays(e.target.value)}
                placeholder="e.g., 7 (for 7 days follow-up)"
              />
              <p className="text-xs text-gray-500 mt-2">Patient will get reminder to book follow-up appointment</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
          >
            ← Back
          </button>
          <button
            type="reset"
            onClick={() => {
              setMedicines([{ name: '', dosage: '', duration: '', instructions: '' }]);
              setPrescriptionNotes('');
              setFollowUpDays('');
            }}
            className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
          >
            🔄 Clear Form
          </button>
          <button
            type="submit"
            disabled={submitting || medicines.every(med => !med.name.trim())}
            className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {submitting ? '⏳ Sending...' : '✓ Send Prescription'}
          </button>
        </div>

        {/* Info Box */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-blue-800">
            <strong>ℹ️ Note:</strong> This prescription will be automatically sent to the patient's dashboard, 
            where they can download it as PDF and show it to any pharmacy. They won't need to visit the hospital for this prescription.
          </p>
        </div>
      </form>
    </div>
  );
};

export default AddPrescription;
