import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import PatientPrescriptions from './PatientPrescriptions';
import LabReportsTable from '../../components/Patient/LabReportsTable';

const MedicalHistory = () => {
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [patientProfile, setPatientProfile] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('records');
  const [expandedDates, setExpandedDates] = useState({});
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [entry, setEntry] = useState({
    testDate: new Date().toISOString().slice(0, 10),
    fastingPlasmaGlucose: '',
    postprandialGlucose: '',
    randomBloodGlucose: '',
    hba1c: '',
    serumInsulin: '',
    ogttResult: '',
    age: '',
    gender: '',
    remarks: ''
  });

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const [profileRes, recordsRes, prescriptionsRes] = await Promise.all([
        api.get('/patient/profile'),
        api.get('/patient/medical-records'),
        api.get('/patient/prescriptions')
      ]);

      setPatientProfile(profileRes.data || null);
      setMedicalRecords(recordsRes.data?.medicalRecords || recordsRes.data || []);
      setPrescriptions(prescriptionsRes.data || []);
    } catch (error) {
      console.error('Failed to fetch medical history', error);
      toast.error('Failed to fetch medical history');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEntry(prev => ({ ...prev, [name]: value }));
  };

  const handleAddEntry = async (e) => {
    e.preventDefault();
    if (!patientProfile || !patientProfile._id) {
      toast.error('Patient ID not available');
      return;
    }

    try {
      await api.post('/patient/medical-records', {
        patientId: patientProfile._id,
        testDate: entry.testDate,
        fastingPlasmaGlucose: entry.fastingPlasmaGlucose,
        postprandialGlucose: entry.postprandialGlucose,
        randomBloodGlucose: entry.randomBloodGlucose,
        hba1c: entry.hba1c,
        serumInsulin: entry.serumInsulin || undefined,
        ogttResult: entry.ogttResult || undefined,
        age: entry.age,
        gender: entry.gender,
        remarks: entry.remarks
      });

      toast.success('Monitoring entry added');
      setShowAddEntry(false);
      setEntry({
        testDate: new Date().toISOString().slice(0, 10),
        fastingPlasmaGlucose: '',
        postprandialGlucose: '',
        randomBloodGlucose: '',
        hba1c: '',
        serumInsulin: '',
        ogttResult: '',
        age: '',
        gender: '',
        remarks: ''
      });
      fetchHistory();
    } catch (err) {
      console.error('Failed to add entry', err);
      toast.error('Failed to add monitoring entry');
    }
  };

  const groupRecordsByDate = () => {
    const grouped = {};
    medicalRecords.forEach((record) => {
      const dateKey = new Date(record.visitDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(record);
    });
    return Object.entries(grouped).sort((a, b) => new Date(b[0]) - new Date(a[0]));
  };

  const toggleDate = (dateKey) => {
    setExpandedDates(prev => ({
      ...prev,
      [dateKey]: !prev[dateKey]
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading medical history...</div>
      </div>
    );
  }

  const displayName = patientProfile?.name
    || `${patientProfile?.userId?.firstName || ''} ${patientProfile?.userId?.lastName || ''}`.trim()
    || 'N/A';

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Medical History</h1>
        <p className="text-gray-600">View your past diagnoses, treatments, and prescriptions</p>

        {patientProfile && (
          <div className="mt-3 text-sm text-gray-700">
            <span className="font-medium">Name:</span> {displayName} |
            <span className="ml-2 font-medium">Age:</span> {patientProfile.age ?? 'N/A'} |
            <span className="ml-2 font-medium">Gender:</span> {patientProfile.gender || patientProfile.userId?.gender || 'N/A'}
          </div>
        )}

        <div className="mt-4">
          <button
            onClick={() => setShowAddEntry(s => !s)}
            className="inline-flex items-center px-3 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
          >
            {showAddEntry ? 'Hide' : 'Add Monitoring Entry'}
          </button>

          <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
            <p className="mb-2">
              <span className="font-medium">Fasting:</span> Take this reading after 8 to 12 hours with no food or drinks other than water.
            </p>
            <p className="mb-2">
              <span className="font-medium">Postprandial:</span> Take this reading about 2 hours after a meal.
            </p>
            <p className="font-medium mb-1">How the workflow works:</p>
            <ol className="list-decimal ml-5 space-y-1 text-blue-900">
              <li>You submit a monitoring entry here.</li>
              <li>Your doctor reviews it and, if needed, issues a prescription.</li>
              <li>Once issued, the prescription appears in the Prescriptions tab for download.</li>
            </ol>
          </div>

          {showAddEntry && (
            <form onSubmit={handleAddEntry} className="mt-4 bg-white border border-gray-200 p-4 rounded-lg space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Test Date</label>
                  <input name="testDate" value={entry.testDate} onChange={handleInputChange} type="date" className="mt-1 block w-full border rounded-md p-2" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Fasting Plasma Glucose (mg/dL)</label>
                  <input name="fastingPlasmaGlucose" value={entry.fastingPlasmaGlucose} onChange={handleInputChange} type="number" step="any" className="mt-1 block w-full border rounded-md p-2" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Postprandial Glucose (mg/dL)</label>
                  <input name="postprandialGlucose" value={entry.postprandialGlucose} onChange={handleInputChange} type="number" step="any" className="mt-1 block w-full border rounded-md p-2" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">Random Blood Glucose (mg/dL)</label>
                  <input name="randomBloodGlucose" value={entry.randomBloodGlucose} onChange={handleInputChange} type="number" step="any" className="mt-1 block w-full border rounded-md p-2" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">HbA1c (%)</label>
                  <input name="hba1c" value={entry.hba1c} onChange={handleInputChange} type="number" step="0.1" className="mt-1 block w-full border rounded-md p-2" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Serum Insulin (uIU/mL) - Optional</label>
                  <input name="serumInsulin" value={entry.serumInsulin} onChange={handleInputChange} type="number" step="any" className="mt-1 block w-full border rounded-md p-2" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700">OGTT Result (mg/dL) - Optional</label>
                  <input name="ogttResult" value={entry.ogttResult} onChange={handleInputChange} type="number" step="any" className="mt-1 block w-full border rounded-md p-2" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Age</label>
                  <input name="age" value={entry.age} onChange={handleInputChange} type="number" className="mt-1 block w-full border rounded-md p-2" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700">Gender</label>
                  <select name="gender" value={entry.gender} onChange={handleInputChange} className="mt-1 block w-full border rounded-md p-2">
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700">Remarks / Notes</label>
                <textarea name="remarks" value={entry.remarks} onChange={handleInputChange} rows={3} className="mt-1 block w-full border rounded-md p-2" />
              </div>

              <div className="flex items-center space-x-3">
                <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-md">Save Entry</button>
                <button type="button" onClick={() => setShowAddEntry(false)} className="px-4 py-2 bg-gray-100 rounded-md">Cancel</button>
                <div className="text-sm text-gray-500">Patient ID will be attached automatically.</div>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="bg-white shadow rounded-lg border-b border-gray-200">
        <div className="flex">
          <button
            onClick={() => setActiveTab('records')}
            className={`py-4 px-6 text-sm font-medium border-b-2 ${activeTab === 'records'
              ? 'border-indigo-500 text-indigo-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            Medical Records ({medicalRecords.length})
          </button>
          <button
            onClick={() => setActiveTab('prescriptions')}
            className={`py-4 px-6 text-sm font-medium border-b-2 ${activeTab === 'prescriptions'
              ? 'border-indigo-500 text-indigo-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
          >
            Prescriptions ({prescriptions.length})
          </button>
        </div>
      </div>

      {activeTab === 'records' && (
        <div className="space-y-4">
          {patientProfile?.labReports?.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Lab Reports - Sugar (Diabetes)</h2>
              <div className="mt-3">
                <LabReportsTable labReports={patientProfile.labReports} />
              </div>
            </div>
          )}

          {medicalRecords.length > 0 ? (
            groupRecordsByDate().map(([dateKey, records]) => (
              <div key={dateKey} className="bg-white shadow rounded-lg overflow-hidden">
                <button
                  onClick={() => toggleDate(dateKey)}
                  className="w-full px-4 py-4 sm:px-6 bg-gradient-to-r from-indigo-50 to-blue-50 hover:from-indigo-100 hover:to-blue-100 flex justify-between items-center border-b border-gray-200 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-lg font-semibold text-indigo-600">{dateKey}</span>
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-white text-gray-700 border border-gray-200">
                      {records.length} record{records.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <svg className={`w-5 h-5 text-indigo-600 transition-transform ${expandedDates[dateKey] ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                  </svg>
                </button>

                {expandedDates[dateKey] && (
                  <div className="divide-y divide-gray-200">
                    {records.map((record) => (
                      <div key={record._id} className="px-4 py-5 sm:p-6 bg-white hover:bg-gray-50 transition-colors">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <div className="flex items-center space-x-3">
                              {(() => {
                                const isReviewed = Boolean(record.doctorId) || record.diagnosis === 'Reviewed';
                                return (
                                  <>
                              <h3 className="text-lg font-medium text-gray-900">{record.diagnosis || 'Medical Record'}</h3>
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${isReviewed ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                {isReviewed ? 'Reviewed' : 'Pending Review'}
                              </span>
                                  </>
                                );
                              })()}
                            </div>
                            <p className="mt-1 text-sm text-gray-500">
                              {record.doctorId?.userId ? `Dr. ${record.doctorId.userId.firstName} ${record.doctorId.userId.lastName}` : 'Awaiting doctor review'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-gray-900">
                              {new Date(record.visitDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 border-t border-gray-200 pt-4">
                          <h4 className="text-sm font-medium text-gray-900 mb-2">Chief Complaint:</h4>
                          <p className="text-sm text-gray-600">{record.chiefComplaint}</p>
                        </div>

                        {record.symptoms?.length > 0 && (
                          <div className="mt-4">
                            <h4 className="text-sm font-medium text-gray-900 mb-2">Symptoms:</h4>
                            <div className="flex flex-wrap gap-2">
                              {record.symptoms.map((symptom, idx) => (
                                <span key={idx} className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-100 text-yellow-800">
                                  {symptom}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {record.vitalSigns && (
                          <div className="mt-4">
                            <h4 className="text-sm font-medium text-gray-900 mb-3">Vital Signs:</h4>
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                              {record.vitalSigns.bloodPressure && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Blood Pressure</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.bloodPressure} mmHg</p>
                                </div>
                              )}
                              {record.vitalSigns.temperature && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Temperature</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.temperature}C</p>
                                </div>
                              )}
                              {record.vitalSigns.glucose && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Glucose (Sugar)</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.glucose} mg/dL</p>
                                </div>
                              )}
                              {record.vitalSigns.heartRate && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Heart Rate</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.heartRate} bpm</p>
                                </div>
                              )}
                              {record.vitalSigns.respiratoryRate && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Respiratory Rate</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.respiratoryRate} breaths/min</p>
                                </div>
                              )}
                              {record.vitalSigns.oxygenSaturation && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Oxygen Saturation</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.oxygenSaturation}%</p>
                                </div>
                              )}
                              {record.vitalSigns.weight && (
                                <div className="bg-gray-50 p-3 rounded-lg">
                                  <p className="text-xs font-medium text-gray-500">Weight</p>
                                  <p className="text-sm font-semibold text-gray-900">{record.vitalSigns.weight} kg</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {record.treatmentPlan && (
                          <div className="mt-4">
                            <h4 className="text-sm font-medium text-gray-900 mb-2">Treatment Plan:</h4>
                            <p className="text-sm text-gray-600">{record.treatmentPlan}</p>
                          </div>
                        )}

                        {record.followUpDate && (
                          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-3">
                            <p className="text-sm font-medium text-green-900">
                              Follow-up Appointment: {new Date(record.followUpDate).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </p>
                          </div>
                        )}

                        {record.notes && (
                          <div className="mt-4 pt-4 border-t border-gray-200">
                            <h4 className="text-sm font-medium text-gray-900 mb-2">Doctor's Notes:</h4>
                            <p className="text-sm text-gray-600">{record.notes}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="mt-4 text-gray-600">No medical records found</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'prescriptions' && <PatientPrescriptions />}
    </div>
  );
};

export default MedicalHistory;
