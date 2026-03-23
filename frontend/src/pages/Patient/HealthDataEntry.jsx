import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const HealthDataEntry = () => {
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [healthDataRecords, setHealthDataRecords] = useState([]);
  const [reportImagePreview, setReportImagePreview] = useState('');
  const [formData, setFormData] = useState({
    testDate: new Date().toISOString().slice(0, 10),
    fastingPlasmaGlucose: '',
    postprandialGlucose: '',
    randomBloodGlucose: '',
    hba1c: '',
    serumInsulin: '',
    ogttResult: '',
    age: '',
    gender: '',
    remarks: '',
    imageUrl: ''
  });

  // Fetch health data on component mount
  useEffect(() => {
    const fetchHealthData = async () => {
      try {
        const res = await api.get('/patient/health-data');
        setHealthDataRecords(res.data.healthData || []);
      } catch (error) {
        console.error('Failed to fetch health data', error);
      } finally {
        setFetchLoading(false);
      }
    };
    fetchHealthData();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setFormData((prev) => ({ ...prev, imageUrl: dataUrl }));
      setReportImagePreview(dataUrl);
    };
    reader.onerror = () => toast.error('Failed to read image file');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // At least one core glucose value is required
    if (!formData.fastingPlasmaGlucose && !formData.postprandialGlucose && !formData.randomBloodGlucose && !formData.hba1c) {
      toast.error('Please enter at least one glucose monitoring value');
      return;
    }

    if (!formData.age || !formData.gender) {
      toast.error('Please enter age and gender');
      return;
    }

    setLoading(true);

    try {
      await api.post('/patient/health-data', {
        testDate: formData.testDate,
        fastingPlasmaGlucose: formData.fastingPlasmaGlucose ? parseFloat(formData.fastingPlasmaGlucose) : null,
        postprandialGlucose: formData.postprandialGlucose ? parseFloat(formData.postprandialGlucose) : null,
        randomBloodGlucose: formData.randomBloodGlucose ? parseFloat(formData.randomBloodGlucose) : null,
        hba1c: formData.hba1c ? parseFloat(formData.hba1c) : null,
        serumInsulin: formData.serumInsulin ? parseFloat(formData.serumInsulin) : null,
        ogttResult: formData.ogttResult ? parseFloat(formData.ogttResult) : null,
        age: formData.age ? parseInt(formData.age) : null,
        gender: formData.gender,
        remarks: formData.remarks,
        imageUrl: formData.imageUrl
      });

      toast.success('Glucose monitoring entry recorded successfully. Your doctor will review it.');
      setFormData({
        testDate: new Date().toISOString().slice(0, 10),
        fastingPlasmaGlucose: '',
        postprandialGlucose: '',
        randomBloodGlucose: '',
        hba1c: '',
        serumInsulin: '',
        ogttResult: '',
        age: '',
        gender: '',
        remarks: '',
        imageUrl: ''
      });
      setReportImagePreview('');
      
      // Refresh health data records
      const res = await api.get('/patient/health-data');
      setHealthDataRecords(res.data.healthData || []);
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Failed to record health data';
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const getGlucoseAlert = () => {
    const values = [
      formData.fastingPlasmaGlucose,
      formData.postprandialGlucose,
      formData.randomBloodGlucose
    ]
      .map((value) => (value === '' || value === null || value === undefined ? null : Number(value)))
      .filter((value) => Number.isFinite(value));

    if (values.length === 0) return null;

    const maxValue = Math.max(...values);
    if (maxValue >= 300) {
      return {
        title: 'Critical',
        message: 'Very high glucose reading detected. Seek medical attention immediately.',
        classes: 'border-red-200 bg-red-50 text-red-800'
      };
    }
    if (maxValue >= 200) {
      return {
        title: 'High',
        message: 'High glucose reading detected. Please contact your doctor soon.',
        classes: 'border-yellow-200 bg-yellow-50 text-yellow-800'
      };
    }
    return {
      title: 'Normal',
      message: 'Glucose readings are within an expected range for many patients.',
      classes: 'border-green-200 bg-green-50 text-green-800'
    };
  };

  const glucoseAlert = getGlucoseAlert();

  return (
    <div className="space-y-6">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
          Health Data Entry
        </h1>
        <p className="text-gray-600">
          Record your health information for your doctor's reference
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Glucose Monitoring Section */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-6">
              Core Glucose Monitoring Values ⭐
            </h3>

            {glucoseAlert && (
              <div className={`mb-4 rounded-lg border px-4 py-3 text-sm ${glucoseAlert.classes}`}>
                <div className="font-semibold">{glucoseAlert.title} Alert</div>
                <div className="mt-1">{glucoseAlert.message}</div>
                <div className="mt-1 text-xs opacity-80">
                  This is a guidance indicator, not a medical diagnosis.
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Test Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Test Date *
                </label>
                <input
                  type="date"
                  name="testDate"
                  value={formData.testDate}
                  onChange={handleChange}
                  required
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              {/* Fasting Plasma Glucose (FPG) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fasting Plasma Glucose (FPG) — mg/dL
                </label>
                <input
                  type="number"
                  name="fastingPlasmaGlucose"
                  value={formData.fastingPlasmaGlucose}
                  onChange={handleChange}
                  step="any"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 100"
                />
                <p className="mt-1 text-xs text-gray-500">Normal: 70-100 mg/dL (after 8+ hrs fasting)</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Postprandial Glucose (After Meal) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Postprandial Glucose (After Meal) — mg/dL
                </label>
                <input
                  type="number"
                  name="postprandialGlucose"
                  value={formData.postprandialGlucose}
                  onChange={handleChange}
                  step="any"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 140"
                />
                <p className="mt-1 text-xs text-gray-500">Normal: &lt;140 mg/dL (2 hrs after eating)</p>
              </div>

              {/* Random Blood Glucose */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Random Blood Glucose — mg/dL
                </label>
                <input
                  type="number"
                  name="randomBloodGlucose"
                  value={formData.randomBloodGlucose}
                  onChange={handleChange}
                  step="any"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 120"
                />
                <p className="mt-1 text-xs text-gray-500">Normal: &lt;200 mg/dL (any time)</p>
              </div>

              {/* HbA1c */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  HbA1c — %
                </label>
                <input
                  type="number"
                  name="hba1c"
                  value={formData.hba1c}
                  onChange={handleChange}
                  step="0.1"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 5.5"
                />
                <p className="mt-1 text-xs text-gray-500">Normal: &lt;5.7% (3-month average)</p>
              </div>
            </div>
          </div>
        </div>

        {/* Optional Glucose Metrics Section */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-6">
              Optional Glucose Metrics 👍
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Serum Insulin */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Serum Insulin — µIU/mL
                </label>
                <input
                  type="number"
                  name="serumInsulin"
                  value={formData.serumInsulin}
                  onChange={handleChange}
                  step="any"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 12"
                />
                <p className="mt-1 text-xs text-gray-500">Normal: 2-19 µIU/mL (fasting)</p>
              </div>

              {/* OGTT Result */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  OGTT Result — mg/dL
                </label>
                <input
                  type="number"
                  name="ogttResult"
                  value={formData.ogttResult}
                  onChange={handleChange}
                  step="any"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 130"
                />
                <p className="mt-1 text-xs text-gray-500">Normal: &lt;140 mg/dL (2 hrs after glucose load)</p>
              </div>
            </div>
          </div>
        </div>

        {/* Supporting Metadata Section */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-6">
              Supporting Metadata ⭐
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Age */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Age *
                </label>
                <input
                  type="number"
                  name="age"
                  value={formData.age}
                  onChange={handleChange}
                  min="0"
                  max="150"
                  required
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="e.g., 45"
                />
              </div>

              {/* Gender */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Gender *
                </label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  required
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            {/* Remarks / Notes */}
            <div className="mb-6">
              <label htmlFor="imageUrl" className="block text-sm font-medium text-gray-700 mb-2">
                Report Image (Optional)
              </label>
              <div className="space-y-3">
                <input
                  id="imageUpload"
                  name="imageUpload"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
                <input
                  id="imageUrl"
                  name="imageUrl"
                  type="url"
                  value={formData.imageUrl.startsWith('data:image') ? '' : formData.imageUrl}
                  onChange={handleChange}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="Or paste image URL: https://example.com/report.jpg"
                />
                {(reportImagePreview || formData.imageUrl.startsWith('data:image')) && (
                  <img
                    src={reportImagePreview || formData.imageUrl}
                    alt="Uploaded report"
                    className="h-28 rounded border border-gray-200 object-cover"
                  />
                )}
              </div>
            </div>

            {/* Remarks / Notes */}
            <div>
              <label htmlFor="remarks" className="block text-sm font-medium text-gray-700 mb-2">
                Remarks / Notes (Optional)
              </label>
              <textarea
                id="remarks"
                name="remarks"
                value={formData.remarks}
                onChange={handleChange}
                rows="3"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="e.g., Any relevant notes, recent diet changes, stress levels, etc..."
              />
            </div>
          </div>
        </div>

        {/* Important Notes */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-blue-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 5v8a2 2 0 01-2 2h-5l-5 4v-4H4a2 2 0 01-2-2V5a2 2 0 012-2h12a2 2 0 012 2zm-11-1a1 1 0 11-2 0 1 1 0 012 0z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-blue-700">
                Your glucose monitoring data will be reviewed by your doctor and added to your medical records. This helps them track your health status and provide better care during consultations.
              </p>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end space-x-4">
          <button
            type="button"
            onClick={() => {
              setFormData({
                testDate: new Date().toISOString().slice(0, 10),
                fastingPlasmaGlucose: '',
                postprandialGlucose: '',
                randomBloodGlucose: '',
                hba1c: '',
                serumInsulin: '',
                ogttResult: '',
                age: '',
                gender: '',
                remarks: '',
                imageUrl: ''
              });
              setReportImagePreview('');
            }}
            className="inline-flex items-center px-6 py-3 border border-gray-300 text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Clear Form
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Recording...' : 'Record Glucose Monitoring Entries'}
          </button>
        </div>
      </form>

      {/* Health Data Records - Display Submitted Entries */}
      <div className="mt-10">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Your Glucose Monitoring Records</h2>
        
        {fetchLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-gray-600">Loading records...</div>
          </div>
        ) : healthDataRecords.length > 0 ? (
          <div className="space-y-4">
            {healthDataRecords.map((record) => (
              <div key={record._id} className="w-full bg-white border border-gray-200 rounded-lg shadow p-3 sm:p-4 flex flex-col sm:flex-row items-start gap-4">
                {/* Left: date & status */}
                <div className="flex-shrink-0 w-full sm:w-56">
                  <h3 className="text-sm sm:text-base font-semibold text-gray-900">
                    {new Date(record.visitDate).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">{record.doctorId ? '✓ Doctor Reviewed' : '⏳ Pending Review'}</p>
                </div>

                {/* Right: compact horizontal metrics */}
                <div className="flex-1 w-full">
                  <div className="flex flex-wrap gap-2 items-stretch">
                    {(record.glucoseMonitoring?.fastingPlasmaGlucose || record.glucoseMonitoring?.fastingPlasmaGlucose === 0) && (
                      <div className="flex-shrink-0 bg-indigo-50 border border-indigo-100 rounded-md px-3 py-2 text-center min-w-[110px]">
                        <p className="text-xs font-medium text-gray-500">FPG</p>
                        <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.fastingPlasmaGlucose} mg/dL</p>
                      </div>
                    )}

                    {(record.glucoseMonitoring?.postprandialGlucose || record.glucoseMonitoring?.postprandialGlucose === 0) && (
                      <div className="flex-shrink-0 bg-indigo-50 border border-indigo-100 rounded-md px-3 py-2 text-center min-w-[110px]">
                        <p className="text-xs font-medium text-gray-500">Post-Meal</p>
                        <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.postprandialGlucose} mg/dL</p>
                      </div>
                    )}

                    {(record.glucoseMonitoring?.randomBloodGlucose || record.glucoseMonitoring?.randomBloodGlucose === 0) && (
                      <div className="flex-shrink-0 bg-indigo-50 border border-indigo-100 rounded-md px-3 py-2 text-center min-w-[110px]">
                        <p className="text-xs font-medium text-gray-500">Random</p>
                        <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.randomBloodGlucose} mg/dL</p>
                      </div>
                    )}

                    {(record.glucoseMonitoring?.hba1c || record.glucoseMonitoring?.hba1c === 0) && (
                      <div className="flex-shrink-0 bg-indigo-50 border border-indigo-100 rounded-md px-3 py-2 text-center min-w-[90px]">
                        <p className="text-xs font-medium text-gray-500">HbA1c</p>
                        <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.hba1c}%</p>
                      </div>
                    )}

                    {(record.glucoseMonitoring?.serumInsulin || record.glucoseMonitoring?.serumInsulin === 0) && (
                      <div className="flex-shrink-0 bg-yellow-50 border border-yellow-100 rounded-md px-3 py-2 text-center min-w-[120px]">
                        <p className="text-xs font-medium text-gray-500">Insulin</p>
                        <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.serumInsulin} µIU/mL</p>
                      </div>
                    )}

                    {(record.glucoseMonitoring?.ogttResult || record.glucoseMonitoring?.ogttResult === 0) && (
                      <div className="flex-shrink-0 bg-yellow-50 border border-yellow-100 rounded-md px-3 py-2 text-center min-w-[100px]">
                        <p className="text-xs font-medium text-gray-500">OGTT</p>
                        <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.ogttResult} mg/dL</p>
                      </div>
                    )}

                    {(record.glucoseMonitoring?.age || record.glucoseMonitoring?.gender) && (
                      <div className="flex-shrink-0 bg-gray-50 border border-gray-100 rounded-md px-3 py-2 text-center min-w-[120px]">
                        {record.glucoseMonitoring?.age && <p className="text-xs font-medium text-gray-500">Age</p>}
                        {record.glucoseMonitoring?.age && <p className="text-sm font-semibold text-gray-900">{record.glucoseMonitoring.age} yrs</p>}
                        {record.glucoseMonitoring?.gender && <p className="text-xs font-medium text-gray-500 mt-1">{record.glucoseMonitoring.gender}</p>}
                      </div>
                    )}
                  </div>

                  {record.imageUrl && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-gray-500 mb-1">Attached Report</p>
                      {record.imageUrl.startsWith('data:image') ? (
                        <img
                          src={record.imageUrl}
                          alt="Health report"
                          className="h-24 rounded border border-gray-200 object-cover"
                        />
                      ) : (
                        <a
                          href={record.imageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm text-indigo-600 hover:text-indigo-700 break-all"
                        >
                          {record.imageUrl}
                        </a>
                      )}
                    </div>
                  )}

                  {record.glucoseMonitoring?.remarks && (
                    <p className="mt-2 text-sm text-gray-600">{record.glucoseMonitoring.remarks}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="mt-4 text-gray-600">No glucose monitoring records yet. Start by filling out the form above.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default HealthDataEntry;
