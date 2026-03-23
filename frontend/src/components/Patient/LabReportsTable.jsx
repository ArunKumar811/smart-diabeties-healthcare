import React from 'react';

const LabReportsTable = ({ labReports = [] }) => {
  if (!labReports || labReports.length === 0) return null;

  const formatDate = (d) => {
    try {
      return new Date(d).toLocaleDateString();
    } catch (e) {
      return '-';
    }
  };

  return (
    <div className="bg-white shadow rounded-lg overflow-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Report Date</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Lab</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Doctor</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Fasting</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">FBS (mg/dL)</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">PPBS (mg/dL)</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">RBS (mg/dL)</th>
            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">HbA1c (%)</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {labReports.map((r, idx) => (
            <tr key={r.reportId || idx} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm text-gray-700">{formatDate(r.reportDate)}</td>
              <td className="px-4 py-3 text-sm text-gray-700">{r.labName || '—'}</td>
              <td className="px-4 py-3 text-sm text-gray-700">{r.doctorName || '—'}</td>
              <td className="px-4 py-3 text-sm text-gray-700">{r.fastingStatus || '—'}</td>
              <td className="px-4 py-3 text-sm text-gray-900 font-semibold">{r.tests?.fbs?.result ?? '—'}</td>
              <td className="px-4 py-3 text-sm text-gray-900 font-semibold">{r.tests?.ppbs?.result ?? '—'}</td>
              <td className="px-4 py-3 text-sm text-gray-900 font-semibold">{r.tests?.rbs?.result ?? '—'}</td>
              <td className="px-4 py-3 text-sm text-gray-900 font-semibold">{r.tests?.hba1c?.result ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default LabReportsTable;
