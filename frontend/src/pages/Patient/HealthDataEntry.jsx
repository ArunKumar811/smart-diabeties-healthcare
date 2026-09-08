import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import {
  getHighestGlucoseAlertLevel,
  getGlucoseAlertThresholds,
  mapGlucoseAlertToDoctorPriority
} from '../../utils/glucoseAlerts';

// Ensure pdfjs-dist is installed: npm install pdfjs-dist
// You might need to adjust the workerSrc path based on your build setup.
// Using unpkg is a common way to get the worker script if you're not bundling it.

const HealthDataEntry = () => {
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [healthDataRecords, setHealthDataRecords] = useState([]);
  const [reportImagePreview, setReportImagePreview] = useState('');
  const [reportFileMeta, setReportFileMeta] = useState({ name: '', type: '' });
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
        toast.error('Failed to load your health records.');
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

  const numericRanges = {
    fastingPlasmaGlucose: { min: 20, max: 600, label: 'Fasting Plasma Glucose' },
    postprandialGlucose: { min: 20, max: 700, label: 'Postprandial Glucose' },
    randomBloodGlucose: { min: 20, max: 700, label: 'Random Blood Glucose' },
    hba1c: { min: 2, max: 20, label: 'HbA1c' },
    serumInsulin: { min: 0.1, max: 500, label: 'Serum Insulin' },
    ogttResult: { min: 20, max: 700, label: 'OGTT Result' },
    age: { min: 0, max: 150, label: 'Age' }
  };

  const medicalImpossibleBounds = {
    fastingPlasmaGlucose: { max: 600, label: 'Fasting Plasma Glucose' },
    postprandialGlucose: { max: 700, label: 'Postprandial Glucose' },
    randomBloodGlucose: { max: 700, label: 'Random Blood Glucose' },
    hba1c: { max: 20, label: 'HbA1c' },
    serumInsulin: { max: 500, label: 'Serum Insulin' },
    ogttResult: { max: 700, label: 'OGTT Result' },
    age: { max: 150, label: 'Age' }
  };

  const validateHealthData = (data) => {
    const issues = [];
    Object.entries(numericRanges).forEach(([field, range]) => {
      const rawValue = data[field];
      if (rawValue === '' || rawValue === null || rawValue === undefined) return;
      const number = Number(rawValue);
      if (!Number.isFinite(number)) {
        issues.push(`${range.label} must be a valid number`);
      } else if (number < range.min || number > range.max) {
        issues.push(`${range.label} must be between ${range.min} and ${range.max}`);
      }
    });
    return issues;
  };

  const getMedicalImpossibleIssues = (data) => {
    const issues = [];

    Object.entries(medicalImpossibleBounds).forEach(([field, bounds]) => {
      const rawValue = data[field];
      if (rawValue === '' || rawValue === null || rawValue === undefined) return;

      const number = Number(rawValue);
      if (!Number.isFinite(number)) return;

      if (number < 0) {
        issues.push(`${bounds.label} cannot be negative`);
        return;
      }

      if (number > bounds.max) {
        issues.push(`${bounds.label} is too high to be medically plausible`);
      }
    });

    return issues;
  };

  const normalizeExtractedValue = (field, value) => {
    if (value === null || value === undefined) return null;
    const number = Number(value);
    const range = numericRanges[field];
    if (!Number.isFinite(number) || !range) return null;
    return number >= range.min && number <= range.max ? number : null;
  };

  const extractFirstNumber = (text, patterns) => {
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1] !== undefined) {
        const parsed = Number(String(match[1]).replace(/,/g, ''));
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    return null;
  };

  const parseLabValuesFromText = (rawText) => {
    const text = String(rawText || '').replace(/\s+/g, ' ').trim();
    if (!text) return null;

    const values = {
      fastingPlasmaGlucose: normalizeExtractedValue('fastingPlasmaGlucose', extractFirstNumber(text, [
        /(?:fasting|fbs|fpg)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/i
      ])),
      postprandialGlucose: normalizeExtractedValue('postprandialGlucose', extractFirstNumber(text, [
        /(?:post\s*prandial|ppbs|post-meal|after meal)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/i
      ])),
      randomBloodGlucose: normalizeExtractedValue('randomBloodGlucose', extractFirstNumber(text, [
        /(?:random(?: blood)? glucose|rbs)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/i
      ])),
      hba1c: normalizeExtractedValue('hba1c', extractFirstNumber(text, [
        /(?:hba1c|a1c)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/i
      ])),
      serumInsulin: normalizeExtractedValue('serumInsulin', extractFirstNumber(text, [
        /(?:serum insulin|insulin)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/i
      ])),
      ogttResult: normalizeExtractedValue('ogttResult', extractFirstNumber(text, [
        /(?:ogtt|oral glucose tolerance)[^0-9]{0,20}([0-9]+(?:\.[0-9]+)?)/i
      ])),
      age: normalizeExtractedValue('age', extractFirstNumber(text, [
        /(?:age)[^0-9]{0,10}([0-9]{1,3})/i
      ])),
      gender: null
    };

    if (/\bfemale\b/i.test(text)) values.gender = 'Female';
    if (/\bmale\b/i.test(text)) values.gender = 'Male';
    if (/\bother\b/i.test(text)) values.gender = 'Other';

    return values;
  };

  const applyExtractedValues = (parsedValues) => {
    if (!parsedValues) return;
    setFormData((prev) => ({
      ...prev,
      fastingPlasmaGlucose: parsedValues.fastingPlasmaGlucose ?? prev.fastingPlasmaGlucose,
      postprandialGlucose: parsedValues.postprandialGlucose ?? prev.postprandialGlucose,
      randomBloodGlucose: parsedValues.randomBloodGlucose ?? prev.randomBloodGlucose,
      hba1c: parsedValues.hba1c ?? prev.hba1c,
      serumInsulin: parsedValues.serumInsulin ?? prev.serumInsulin,
      ogttResult: parsedValues.ogttResult ?? prev.ogttResult,
      age: parsedValues.age ?? prev.age,
      gender: parsedValues.gender ?? prev.gender
    }));
  };

  const extractPdfText = async (file) => {
    const buffer = await file.arrayBuffer();
    try {
      // Dynamically import pdfjs-dist
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

      // Set the worker source for pdfjs-dist. This is crucial.
      // You might need to adjust this path based on your project setup or build tools.
      // If using a bundler like Webpack or Vite, you might need to configure it to handle worker files.
      // For simplicity, using unpkg here. Ensure pdfjs-dist is installed (`npm install pdfjs-dist`).
      pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

      const loadingTask = pdfjs.getDocument({ data: buffer });
      const pdf = await loadingTask.promise;
      let mergedText = '';

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item) => item.str).join(' ');
        mergedText += `${pageText}\n`;
      }
      return mergedText;
    } catch (error) {
      console.error("Error extracting PDF text:", error);
      // Fallback: return raw text if PDF parsing fails
      return new TextDecoder('latin1').decode(buffer);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    if (!isImage && !isPdf) {
      toast.error('Please upload an image or PDF file');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File is too large. Please upload a file up to 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setFormData((prev) => ({ ...prev, imageUrl: dataUrl }));
      setReportImagePreview(isImage ? dataUrl : '');
      setReportFileMeta({ name: file.name || 'Uploaded file', type: file.type || '' });

      if (isPdf) {
        try {
          const extractedText = await extractPdfText(file);
          const parsed = parseLabValuesFromText(extractedText);
          applyExtractedValues(parsed);
          toast.info('PDF values extracted. Please verify before submitting.');
        } catch (extractError) {
          console.error("PDF extraction failed:", extractError);
          toast.warning('PDF uploaded, but auto extraction failed. Please enter values manually.');
        }
      }
    };
    reader.onerror = () => toast.error('Failed to read file');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const hasUploadedReport = Boolean(formData.imageUrl && String(formData.imageUrl).trim());
    const hasCoreValues = Boolean(
      formData.fastingPlasmaGlucose ||
      formData.postprandialGlucose ||
      formData.randomBloodGlucose ||
      formData.hba1c
    );

    // At least one core glucose value is required if no report is uploaded
    if (!hasUploadedReport && !hasCoreValues) {
      toast.error('Please upload a report or enter at least one glucose monitoring value');
      return;
    }

    // Age and gender are required if no report is uploaded
    if (!hasUploadedReport && (!formData.age || !formData.gender)) {
      toast.error('Please enter age and gender if you are not uploading a report.');
      return;
    }

    const impossibleIssues = getMedicalImpossibleIssues(formData);
    if (impossibleIssues.length) {
      toast.error(impossibleIssues[0]);
      return;
    }

    const validationErrors = validateHealthData(formData);
    if (validationErrors.length) {
      toast.error(validationErrors[0]);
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
        age: formData.age ? parseInt(formData.age, 10) : null, // Use radix 10
        gender: formData.gender,
        remarks: formData.remarks,
        imageUrl: formData.imageUrl
      });

      toast.success('Glucose monitoring entry recorded successfully. Your doctor will review it.');
      // Reset form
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
      setReportFileMeta({ name: '', type: '' });

      // Refresh health data records
      const res = await api.get('/patient/health-data');
      setHealthDataRecords(res.data.healthData || []);
    } catch (error) {
      console.error('Failed to record health data:', error);
      const errorMsg = error.response?.status === 413
        ? 'Upload too large. Please use a smaller file (max 5MB).'
        : (error.response?.data?.message || 'Failed to record health data. Please try again.');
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

    const ageValue = formData.age === '' || formData.age === null || formData.age === undefined
      ? undefined
      : Number(formData.age);
    const numericAge = Number.isFinite(ageValue) ? ageValue : undefined;

    const ageLabel = numericAge === undefined
      ? 'adult default'
      : numericAge < 18
        ? 'child'
        : numericAge >= 65
          ? 'senior'
          : 'adult';

    const thresholds = getGlucoseAlertThresholds(numericAge);
    const glucoseLevel = getHighestGlucoseAlertLevel(values, numericAge);
    const alertPriority = mapGlucoseAlertToDoctorPriority(glucoseLevel);

    // Added threshold message to be more informative
    const thresholdMessage = `Age-aware limits (${ageLabel}): warning if <=${thresholds.warningLow} or >=${thresholds.warningHigh} mg/dL; critical if <=${thresholds.criticalLow} or >=${thresholds.criticalHigh} mg/dL.`;

    if (alertPriority === 'high') {
      return {
        title: 'High',
        message: 'Very high glucose reading detected. Contact your doctor immediately.',
        classes: 'border-red-200 bg-red-50 text-red-800',
        thresholdMessage
      };
    }
    if (alertPriority === 'medium') {
      return {
        title: 'Medium',
        message: 'High glucose reading detected. Please contact your doctor soon.',
        classes: 'border-yellow-200 bg-yellow-50 text-yellow-800',
        thresholdMessage
      };
    }
    return {
      title: 'Normal',
      message: 'Glucose readings are within an expected range for many patients.',
      classes: 'border-green-200 bg-green-50 text-green-800',
      thresholdMessage
    };
  };

  const glucoseAlert = getGlucoseAlert();
  const medicalImpossibleIssues = getMedicalImpossibleIssues(formData);

  return (
    <div className="space-y-6 p-4 md:p-8">
      <div className="mb-6 md:mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
            Health Data Entry
          </h1>
          <p className="text-gray-600">
            Record your health information for your doctor's reference
          </p>
        </div>
        <div className="flex-shrink-0">
          <label htmlFor="quickUpload" className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 cursor-pointer transition">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Upload Lab Report
            <input
              id="quickUpload"
              type="file"
              className="hidden"
              accept="image/*,application/pdf"
              onChange={handleImageUpload}
            />
          </label>
        </div>
      </div>

      {(reportImagePreview || (reportFileMeta.type === 'application/pdf' && formData.imageUrl.startsWith('data:application/pdf'))) && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 mb-6 animate-pulse-subtle">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 bg-white rounded border border-indigo-100 overflow-hidden flex items-center justify-center">
                {reportImagePreview ? (
                  <img src={reportImagePreview} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xs font-semibold text-indigo-700">PDF</span>
                )}
              </div>
              <div>
                <h4 className="text-sm font-bold text-indigo-900">Lab Report Ready</h4>
                <p className="text-xs text-indigo-700">
                  {reportFileMeta.name ? `${reportFileMeta.name} attached.` : 'File attached.'} Fill the metrics below to complete the entry.
                </p>
              </div>
            </div>
            <button
              onClick={() => { setReportImagePreview(''); setReportFileMeta({ name: '', type: '' }); setFormData(p => ({ ...p, imageUrl: '' })); }}
              className="text-indigo-400 hover:text-indigo-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Glucose Monitoring Section */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-6">
              Core Glucose Monitoring Values ⭐
            </h3>

            {medicalImpossibleIssues.length > 0 && (
              <div className="mb-4 rounded-lg border border-red-200 border-l-4 border-l-red-600 bg-red-50 px-4 py-3 text-sm text-red-900">
                <div className="font-semibold">Medical Impossible Values Detected</div>
                <div className="mt-1">Please correct these entries before submitting:</div>
                <div className="mt-1 space-y-0.5">
                  {medicalImpossibleIssues.map((issue) => (
                    <div key={issue}>- {issue}</div>
                  ))}
                </div>
              </div>
            )}

            {glucoseAlert && (
              <div className={`mb-4 rounded-lg border px-4 py-3 text-sm ${glucoseAlert.classes}`}>
                <div className="font-semibold">{glucoseAlert.title} Alert</div>
                <div className="mt-1">{glucoseAlert.message}</div>
                <div className="mt-1 text-xs opacity-90">{glucoseAlert.thresholdMessage}</div>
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
                  min="20"
                  max="600"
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
                  min="20"
                  max="700"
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
                  min="20"
                  max="700"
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
                  min="2"
                  max="20"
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
                  min="0.1"
                  max="500"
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
                  min="20"
                  max="700"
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

            {/* Report Image Upload */}
            <div className="mb-6">
              <label htmlFor="imageUpload" className="block text-sm font-medium text-gray-700 mb-2">
                Report Image (Optional)
              </label>
              <div className="space-y-3">
                <input
                  id="imageUpload"
                  name="imageUpload"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleImageUpload}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
                {/* Optional: URL input for report */}
                <input
                  id="imageUrl"
                  name="imageUrl"
                  type="url"
                  value={formData.imageUrl.startsWith('data:') ? '' : formData.imageUrl}
                  onChange={handleChange}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  placeholder="Or paste image/PDF URL: https://example.com/report.pdf"
                />
                {/* Preview for image uploads */}
                {(reportImagePreview || formData.imageUrl.startsWith('data:image')) && (
                  <img
                    src={reportImagePreview || formData.imageUrl}
                    alt="Uploaded report"
                    className="h-28 rounded border border-gray-200 object-cover"
                  />
                )}
                {/* Link for PDF uploads (if not previewed as image) */}
                {!reportImagePreview && formData.imageUrl.startsWith('data:application/pdf') && (
                  <a
                    href={formData.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center px-3 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                  >
                    Open Attached PDF
                  </a>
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
              setReportFileMeta({ name: '', type: '' });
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
            {healthDataRecords.map((record) => {
              // Calculate alert level for this record
              const recordValues = [
                record.glucoseMonitoring?.fastingPlasmaGlucose,
                record.glucoseMonitoring?.postprandialGlucose,
                record.glucoseMonitoring?.randomBloodGlucose
              ]
                .map((value) => (value === '' || value === null || value === undefined ? null : Number(value)))
                .filter((value) => Number.isFinite(value));

              const recordAge = record.glucoseMonitoring?.age === '' || record.glucoseMonitoring?.age === null || record.glucoseMonitoring?.age === undefined
                ? undefined
                : Number(record.glucoseMonitoring?.age);
              const numericRecordAge = Number.isFinite(recordAge) ? recordAge : undefined;

              const recordGlucoseLevel = recordValues.length > 0 ? getHighestGlucoseAlertLevel(recordValues, numericRecordAge) : null;
              const recordAlertPriority = recordGlucoseLevel ? mapGlucoseAlertToDoctorPriority(recordGlucoseLevel) : null;

              const getAlertDisplay = (priority) => {
                if (priority === 'high') {
                  return {
                    label: 'High',
                    color: 'bg-red-100 text-red-800 border-red-200',
                    icon: '🚨'
                  };
                }
                if (priority === 'medium') {
                  return {
                    label: 'Medium',
                    color: 'bg-yellow-100 text-yellow-800 border-yellow-200',
                    icon: '⚠️'
                  };
                }
                return {
                  label: 'Normal',
                  color: 'bg-green-100 text-green-800 border-green-200',
                  icon: '✅'
                };
              };

              const alertDisplay = recordAlertPriority ? getAlertDisplay(recordAlertPriority) : null;

              return (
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
                    <p className="text-xs text-gray-500 mt-1">{record.doctorId ? '✓ Completed' : '⏳ Pending Review'}</p>
                    {/* Alert Level Badge */}
                    {alertDisplay && (
                      <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border mt-2 ${alertDisplay.color}`}>
                        <span className="mr-1">{alertDisplay.icon}</span>
                        {alertDisplay.label}
                      </div>
                    )}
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
                            className="inline-flex items-center px-3 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                          >
                            Open Attached File
                          </a>
                        )}
                      </div>
                    )}

                    {record.glucoseMonitoring?.remarks && (
                      <p className="mt-2 text-sm text-gray-600">{record.glucoseMonitoring.remarks}</p>
                    )}
                  </div>
                </div>
              );
            })}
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