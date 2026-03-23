import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const LabTestMonitoring = () => {
  const [labTests, setLabTests] = useState([]);
  const [criticalTests, setCriticalTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, critical, pending, verified

  useEffect(() => {
    fetchLabTests();
  }, [filter]);

  const fetchLabTests = async () => {
    try {
      const url = filter === 'all'
        ? '/admin/lab-tests'
        : `/admin/lab-tests?status=${filter}`;
      const response = await api.get(url);
      setLabTests(response.data.tests);
      setCriticalTests(response.data.critical || []);
    } catch (error) {
      toast.error('Failed to fetch lab tests');
    } finally {
      setLoading(false);
    }
  };

  const verifyLabTest = async (testId) => {
    try {
      await api.patch(`/admin/lab-tests/${testId}/verify`);
      toast.success('Lab test verified');
      fetchLabTests();
    } catch (error) {
      toast.error('Failed to verify lab test');
    }
  };

  const assignDoctor = async (testId, doctorId) => {
    try {
      await api.patch(`/admin/lab-tests/${testId}/assign-doctor`, { doctorId });
      toast.success('Doctor assigned');
      fetchLabTests();
    } catch (error) {
      toast.error('Failed to assign doctor');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-semibold text-gray-700">Loading lab tests...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          🧪 Lab Test Monitoring
        </h1>
        <p className="text-gray-600">Monitor and manage lab test results</p>
      </div>

      {/* Critical Tests Alert */}
      {criticalTests.length > 0 && (
        <div className="bg-red-50 border-l-4 border-red-500 rounded-lg p-6 shadow-md">
          <div className="flex items-start">
            <div className="text-3xl mr-4">🔴</div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-red-900 mb-3">Critical Lab Results</h3>
              <div className="space-y-2">
                {criticalTests.map((test, idx) => (
                  <div key={idx} className="bg-white rounded p-3 border-l-4 border-red-500">
                    <p className="text-sm font-semibold text-red-900">
                      {test.testName}: {test.value} {test.unit}
                    </p>
                    <p className="text-xs text-red-700 mt-1">
                      Patient: {test.patientName} | Normal Range: {test.normalRange}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Buttons */}
      <div className="flex flex-wrap gap-2">
        {['all', 'critical', 'pending', 'verified'].map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === status
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {status === 'all' && '📋 All'}
            {status === 'critical' && '🔴 Critical'}
            {status === 'pending' && '⏳ Pending Review'}
            {status === 'verified' && '✓ Verified'}
          </button>
        ))}
      </div>

      {/* Lab Tests Table */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
          <h2 className="text-lg font-bold text-gray-900">Lab Test Results</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Patient</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Test Name</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Value</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Normal Range</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {labTests.length > 0 ? (
                labTests.map((test) => (
                  <tr key={test._id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">{test.patientName}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{test.testName}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {test.value} {test.unit}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">{test.normalRange}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-3 py-1 text-xs font-bold rounded-full ${
                        test.critical
                          ? 'bg-red-100 text-red-800'
                          : test.verified
                          ? 'bg-green-100 text-green-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {test.critical ? '🔴 Critical' : test.verified ? '✓ Verified' : '⏳ Pending'}
                      </span>
                    </td>
                    <td className="px-6 py-4 space-x-2">
                      {!test.verified && (
                        <button
                          onClick={() => verifyLabTest(test._id)}
                          className="px-3 py-1 bg-green-600 text-white text-xs font-semibold rounded hover:bg-green-700 transition"
                        >
                          ✓ Verify
                        </button>
                      )}
                      <button
                        onClick={() => assignDoctor(test._id, 'doctorId')}
                        className="px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded hover:bg-blue-700 transition"
                      >
                        👨‍⚕️ Assign
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500">
                    No lab tests found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default LabTestMonitoring;
