import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';

const Reports = () => {
  const [reportType, setReportType] = useState('monthly');
  const [dateRange, setDateRange] = useState({
    startDate: '',
    endDate: ''
  });
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append('type', reportType);
      if (dateRange.startDate) params.append('startDate', dateRange.startDate);
      if (dateRange.endDate) params.append('endDate', dateRange.endDate);

      const response = await api.get(`/admin/reports?${params.toString()}`);
      setReports(response.data);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to fetch reports');
    } finally {
      setLoading(false);
    }
  }, [dateRange.endDate, dateRange.startDate, reportType]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const summary = reports?.summary || {};
  const financial = reports?.financial || {};
  const doctorPerformance = reports?.doctorPerformance || [];
  const periodText = useMemo(() => {
    if (!reports?.period?.startDate || !reports?.period?.endDate) return 'Current month';
    return `${new Date(reports.period.startDate).toLocaleDateString()} to ${new Date(
      reports.period.endDate
    ).toLocaleDateString()}`;
  }, [reports]);

  const exportReport = () => {
    if (!reports) return;
    const blob = new Blob([JSON.stringify(reports, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hospital-report-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Report exported');
  };

  const cards = [
    { label: 'Total Appointments', value: summary.totalAppointments || 0, color: 'text-sky-700' },
    { label: 'Completed', value: summary.completedAppointments || 0, color: 'text-emerald-700' },
    { label: 'Pending', value: summary.pendingAppointments || 0, color: 'text-amber-700' },
    { label: 'Prescriptions Issued', value: summary.totalPrescriptionsIssued || 0, color: 'text-indigo-700' },
    { label: 'Total Patients', value: summary.totalPatients || 0, color: 'text-violet-700' },
    { label: 'Total Doctors', value: summary.totalDoctors || 0, color: 'text-cyan-700' }
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-teal-800 p-6 text-white">
        <h1 className="text-2xl font-bold">Hospital Reports</h1>
        <p className="mt-1 text-sm text-slate-100">Period: {periodText}</p>
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            >
              <option value="monthly">Monthly Hospital Report</option>
              <option value="appointments">Appointments Report</option>
              <option value="financial">Financial Report</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">Start Date</label>
            <input
              type="date"
              name="startDate"
              value={dateRange.startDate}
              onChange={(e) => setDateRange((prev) => ({ ...prev, startDate: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">End Date</label>
            <input
              type="date"
              name="endDate"
              value={dateRange.endDate}
              onChange={(e) => setDateRange((prev) => ({ ...prev, endDate: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              onClick={fetchReports}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Refresh
            </button>
            <button
              onClick={exportReport}
              className="w-full rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600"
            >
              Export
            </button>
          </div>
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl bg-white p-8 text-center text-slate-600 shadow-sm ring-1 ring-slate-200">
          Loading report...
        </div>
      )}

      {!loading && reports && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <div key={card.label} className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <p className="text-xs font-semibold uppercase text-slate-500">{card.label}</p>
                <p className={`mt-2 text-3xl font-bold ${card.color}`}>{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 xl:col-span-2">
              <h2 className="text-lg font-semibold text-slate-900">Doctor Performance</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                      <th className="px-3 py-2">Doctor</th>
                      <th className="px-3 py-2">Specialization</th>
                      <th className="px-3 py-2">Appointments</th>
                      <th className="px-3 py-2">Completed</th>
                      <th className="px-3 py-2">Patients</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doctorPerformance.length > 0 ? (
                      doctorPerformance.map((doc) => (
                        <tr key={String(doc.doctorId)} className="border-b border-slate-100">
                          <td className="px-3 py-2 font-semibold text-slate-800">{doc.doctorName}</td>
                          <td className="px-3 py-2 text-slate-600">{doc.specialization}</td>
                          <td className="px-3 py-2 text-slate-700">{doc.totalAppointments}</td>
                          <td className="px-3 py-2 text-emerald-700">{doc.completedAppointments}</td>
                          <td className="px-3 py-2 text-slate-700">{doc.patientCount}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="px-3 py-6 text-slate-500" colSpan={5}>
                          No doctor activity in selected period.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">Most Active Doctor</h2>
              {summary.mostActiveDoctor ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xl font-bold text-slate-900">{summary.mostActiveDoctor.doctorName}</p>
                  <p className="text-sm text-slate-600">{summary.mostActiveDoctor.specialization}</p>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="text-sm text-slate-700">
                      Appointments: <span className="font-bold">{summary.mostActiveDoctor.totalAppointments}</span>
                    </p>
                    <p className="text-sm text-slate-700">
                      Completed: <span className="font-bold">{summary.mostActiveDoctor.completedAppointments}</span>
                    </p>
                    <p className="text-sm text-slate-700">
                      Patients: <span className="font-bold">{summary.mostActiveDoctor.patientCount}</span>
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No activity available.</p>
              )}

              {reportType === 'financial' && (
                <div className="mt-6 rounded-lg border border-slate-200 p-3">
                  <h3 className="text-sm font-semibold text-slate-900">Financial Summary</h3>
                  <p className="mt-2 text-sm text-slate-700">
                    Total Billed: <span className="font-bold">{financial.totalBilled || 0}</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    Total Paid: <span className="font-bold">{financial.totalPaid || 0}</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    Collection Rate: <span className="font-bold">{financial.collectionRate || 0}%</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    Overdue Amount: <span className="font-bold">{financial.overdueAmount || 0}</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    Avg Revenue / Completed Visit: <span className="font-bold">{financial.averageRevenuePerAppointment || 0}</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    Pending Bills: <span className="font-bold">{financial.pendingBills || 0}</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Reports;
