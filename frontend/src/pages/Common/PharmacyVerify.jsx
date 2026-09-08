import React, { useState } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const PharmacyVerify = () => {
    const [prescriptionId, setPrescriptionId] = useState('');
    const [loading, setLoading] = useState(false);
    const [prescription, setPrescription] = useState(null);

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!prescriptionId) return;

        setLoading(true);
        setPrescription(null);
        try {
            const response = await api.get(`/verify/prescription/${prescriptionId}/summary`);
            setPrescription(response.data);
            toast.success('Prescription verified successfully');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Prescription not found or invalid');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
                <div className="text-center mb-12">
                    <h1 className="text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
                        💊 Pharmacy Verification Portal
                    </h1>
                    <p className="text-lg text-slate-600">
                        Instantly verify digital prescriptions and view medication details.
                    </p>
                </div>

                {/* Search Section */}
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 transition-all duration-300 hover:shadow-2xl">
                    <div className="p-8">
                        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
                            <input
                                type="text"
                                placeholder="Enter Prescription ID (e.g., PRX000004)"
                                value={prescriptionId}
                                onChange={(e) => setPrescriptionId(e.target.value.toUpperCase())}
                                className="flex-1 px-5 py-4 bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg font-medium transition-all"
                                required
                            />
                            <button
                                type="submit"
                                disabled={loading}
                                className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-lg transition-all transform active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <span className="flex items-center gap-2">
                                        <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                        Verifying...
                                    </span>
                                ) : (
                                    'Verify Now'
                                )}
                            </button>
                        </form>
                    </div>
                </div>

                {/* Results Section */}
                {prescription && (
                    <div className="mt-12 animate-in fade-in slide-in-from-bottom-5 duration-500">
                        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
                            {/* Header */}
                            <div className="px-8 py-6 bg-slate-900 text-white flex justify-between items-center">
                                <div>
                                    <h2 className="text-2xl font-bold">Prescription Details</h2>
                                    <p className="text-slate-400 text-sm mt-1">ID: {prescription.prescriptionId}</p>
                                </div>
                                <span className={`px-4 py-1.5 rounded-full text-sm font-bold uppercase tracking-wider ${prescription.status === 'active' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'
                                    }`}>
                                    {prescription.status}
                                </span>
                            </div>

                            {/* Patient & Doctor Info */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 border-b border-slate-100">
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest">Patient Information</h3>
                                    <div className="bg-slate-50 p-4 rounded-xl">
                                        <p className="text-xl font-bold text-slate-800">{prescription.patient.name}</p>
                                        <p className="text-sm text-slate-600 mt-1">Issued: {new Date(prescription.issuedAt).toLocaleDateString()}</p>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest">Doctor Details</h3>
                                    <div className="bg-slate-50 p-4 rounded-xl">
                                        <p className="text-xl font-bold text-slate-800">{prescription.doctor.name}</p>
                                        <p className="text-sm text-slate-600 mt-1">License: {prescription.doctor.licenseNumber || 'Verified Medical Professional'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Medication List */}
                            <div className="p-8">
                                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">Medications & Dosage</h3>
                                <div className="space-y-4">
                                    {prescription.medications && prescription.medications.length > 0 ? (
                                        prescription.medications.map((med, index) => (
                                            <div key={index} className="flex items-start gap-4 p-5 bg-blue-50 border border-blue-100 rounded-xl">
                                                <div className="flex-shrink-0 w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white text-xl">
                                                    💊
                                                </div>
                                                <div>
                                                    <p className="text-lg font-bold text-blue-900">{med.name}</p>
                                                    <p className="text-blue-700 font-medium">{med.dosage} — {med.frequency}</p>
                                                    <p className="text-sm text-blue-600/80 mt-1 italic">{med.duration}</p>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-slate-500 italic">No medications listed.</p>
                                    )}
                                </div>

                                {prescription.notes && (
                                    <div className="mt-8 p-6 bg-slate-50 rounded-xl border border-slate-200">
                                        <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-2">Doctor's Notes</h4>
                                        <p className="text-slate-700 leading-relaxed">{prescription.notes}</p>
                                    </div>
                                )}
                            </div>

                            {/* Validity Footer */}
                            <div className="px-8 py-5 bg-slate-50 border-t border-slate-100 text-center">
                                <p className="text-sm text-slate-500">
                                    {prescription.validUntil
                                        ? `This prescription remains valid until ${new Date(prescription.validUntil).toLocaleDateString()}.`
                                        : 'This is a single-use verified digital prescription.'}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Help Text */}
                {!prescription && !loading && (
                    <div className="mt-12 text-center text-slate-500 bg-white/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-200">
                        <p className="text-sm">
                            Pharmacists: Please ensure the Prescription ID matches the physical or digital document provided by the patient.
                            The ID is typically located at the top-right corner of the HubHealth prescription.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PharmacyVerify;
