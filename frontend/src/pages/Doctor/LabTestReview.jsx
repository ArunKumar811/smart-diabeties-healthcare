import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { getGlucoseAlertLevel, isGlucoseRelatedTestName } from '../../utils/glucoseAlerts';

const LabTestReview = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [labTests, setLabTests] = useState([]);
  const [selectedTest, setSelectedTest] = useState(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchLabTests();
  }, [patientId]);

  const fetchLabTests = async () => {
    try {
      const response = await api.get(`/doctor/lab-tests/${patientId}`);
      setPatient(response.data.patient);
      setLabTests(response.data.labTests || []);
      if (response.data.labTests?.length > 0) {
        setSelectedTest(response.data.labTests[0]);
      }
    } catch (error) {
      toast.error('Failed to fetch lab tests');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedTest || !notes.trim()) {
      toast.error('Please enter notes');
      return;
    }

    setSaving(true);
    try {
      await api.patch(`/doctor/lab-tests/${selectedTest._id}/notes`, {
        doctorNotes: notes
      });
      toast.success('Notes saved successfully');
      fetchLabTests();
      setNotes('');
    } catch (error) {
      toast.error('Failed to save notes');
    } finally {
      setSaving(false);
    }
  };

  const getAlertLevel = (test) => {
    if (!test) return 'normal';

    if (isGlucoseRelatedTestName(test.testName)) {
      const readingAge = test.age ?? test.patientAge ?? patient?.age;
      const level = getGlucoseAlertLevel(test.result, readingAge);
      if (level !== 'unknown') return level;
    }

    if (test.isCritical) return 'critical';
    if (Array.isArray(test.flagged) && test.flagged.some((f) => String(f).toLowerCase().includes('critical'))) return 'critical';
    if (typeof test.flagged === 'string' && test.flagged.toLowerCase().includes('critical')) return 'critical';

    if (test.isMedium) return 'medium';

    return 'normal';
  };

  const isCritical = (test) => getAlertLevel(test) === 'critical';
  const isWarning = (test) => getAlertLevel(test) === 'warning';
  const isMedium = (test) => getAlertLevel(test) === 'medium';

  const criticalTests = labTests.filter(isCritical);
  const warningTests = labTests.filter(isWarning);
  const mediumTests = labTests.filter(isMedium);

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">Loading lab tests...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Lab Test Review</h1>
          <p className="text-gray-600 mt-1">
            {patient?.userId?.firstName} {patient?.userId?.lastName}
          </p>
        </div>
        <button
          onClick={() => navigate('/doctor/records')}
          className="text-indigo-600 hover:text-indigo-700 text-sm font-medium"
        >
          ← Back
        </button>
      </div>

      {/* Critical Alerts */}
      {criticalTests.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-600 rounded-lg p-4">
          <div className="flex items-start">
            <span className="text-2xl mr-3">🚨</span>
            <div>
              <h3 className="font-semibold text-red-900 mb-2">Critical Lab Results</h3>
              <div className="space-y-2">
                {criticalTests.map((test) => (
                  <div key={test._id} className="text-sm text-red-800">
                    <span className="font-medium">{test.testName}:</span> {test.result}
                    {test.normalRange && <span className="text-red-700"> (Normal: {test.normalRange})</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Medium Alerts */}
      {mediumTests.length > 0 && criticalTests.length === 0 && (
        <div className="bg-blue-50 border-l-4 border-blue-600 rounded-lg p-4">
          <div className="flex items-start">
            <span className="text-2xl mr-3">⚠️</span>
            <div>
              <h3 className="font-semibold text-blue-900 mb-2">Medium Lab Results</h3>
              <div className="space-y-2">
                {mediumTests.map((test) => (
                  <div key={test._id} className="text-sm text-blue-800">
                    <span className="font-medium">{test.testName}:</span> {test.result}
                    {test.normalRange && <span className="text-blue-700"> (Normal: {test.normalRange})</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {warningTests.length > 0 && criticalTests.length === 0 && mediumTests.length === 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-600 rounded-lg p-4">
          <div className="flex items-start">
            <span className="text-2xl mr-3">⚠️</span>
            <div>
              <h3 className="font-semibold text-yellow-900 mb-2">Abnormal Lab Results</h3>
              <div className="space-y-2">
                {warningTests.map((test) => (
                  <div key={test._id} className="text-sm text-yellow-800">
                    <span className="font-medium">{test.testName}:</span> {test.result}
                    {test.normalRange && <span className="text-yellow-700"> (Normal: {test.normalRange})</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lab Tests List */}
        <div className="bg-white shadow rounded-lg p-4">
          <h2 className="font-semibold text-gray-900 mb-4">Lab Tests</h2>
          <div className="space-y-2">
            {labTests.map((test) => (
              <button
                key={test._id}
                onClick={() => {
                  setSelectedTest(test);
                  setNotes(test.doctorNotes || '');
                }}
                className={`w-full text-left p-3 rounded border-2 transition ${
                  selectedTest?._id === test._id
                    ? 'border-indigo-600 bg-indigo-50'
                    : 'border-gray-200 hover:border-gray-300'
                } ${isCritical(test) ? 'bg-red-50' : isWarning(test) ? 'bg-yellow-50' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">{test.testName}</span>
                  {!isCritical(test) && isWarning(test) && <span className="text-yellow-700 text-lg">⚠️</span>}
                  {isCritical(test) && <span className="text-red-600 text-lg">⚠️</span>}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {new Date(test.testDate).toLocaleDateString()}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Test Details */}
        {selectedTest && (
          <div className="lg:col-span-2 space-y-4">
            {/* Test Information */}
            <div className="bg-white shadow rounded-lg p-6">
              <h2 className="font-semibold text-gray-900 mb-4">Test Details</h2>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-gray-600">Test Name</p>
                  <p className="font-medium text-gray-900">{selectedTest.testName}</p>
                </div>
                <div>
                  <p className="text-gray-600">Result</p>
                  <p className={`font-medium ${
                    isCritical(selectedTest)
                      ? 'text-red-600'
                      : isWarning(selectedTest)
                        ? 'text-yellow-700'
                        : 'text-gray-900'
                  }`}>
                    {selectedTest.result}
                  </p>
                </div>
                {selectedTest.normalRange && (
                  <div>
                    <p className="text-gray-600">Normal Range</p>
                    <p className="font-medium text-gray-900">{selectedTest.normalRange}</p>
                  </div>
                )}
                <div>
                  <p className="text-gray-600">Test Date</p>
                  <p className="font-medium text-gray-900">
                    {new Date(selectedTest.testDate).toLocaleDateString()}
                  </p>
                </div>
                {selectedTest.uploadedBy && (
                  <div>
                    <p className="text-gray-600">Uploaded By</p>
                    <p className="font-medium text-gray-900">{selectedTest.uploadedBy}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Doctor Notes */}
            <div className="bg-white shadow rounded-lg p-6">
              <h2 className="font-semibold text-gray-900 mb-4">Notes & Observations</h2>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add your observations and notes about this lab result"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                rows="6"
              />
              <button
                onClick={handleSaveNotes}
                disabled={saving}
                className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-6 rounded font-medium disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LabTestReview;
