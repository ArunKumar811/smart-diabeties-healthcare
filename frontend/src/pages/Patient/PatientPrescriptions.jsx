import React, { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { 
  FileText, Download, 
  Activity, ChevronRight, ChevronDown, Pill, 
  Search, Clock, AlertCircle, CheckCircle2
} from 'lucide-react';

const PatientPrescriptions = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchPrescriptions = useCallback(async () => {
    setLoading(true);
    try {
      const url = filter === 'all' ? '/patient/prescriptions' : `/patient/prescriptions?status=${filter}`;
      const response = await api.get(url);
      setPrescriptions(response.data || []);
    } catch (error) {
      toast.error('Failed to fetch prescriptions');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchPrescriptions();
  }, [fetchPrescriptions]);

  const markAsDownloaded = async (prescriptionId) => {
    try {
      await api.patch(`/patient/prescriptions/${prescriptionId}/mark-downloaded`);
    } catch (error) {
      // no-op for user flow
    }
  };

  const downloadPrescription = async (prescriptionId) => {
    try {
      const response = await api.get(`/patient/prescriptions/${prescriptionId}/download`, {
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `prescription-${prescriptionId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      await markAsDownloaded(prescriptionId);
      await fetchPrescriptions();
      toast.success('Prescription downloaded');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to download prescription');
    }
  };

  const totalCount = prescriptions.length;
  const downloadedCount = prescriptions.filter((p) => p.downloaded).length;
  const pendingCount = totalCount - downloadedCount;

  const filteredPrescriptions = prescriptions.filter(p => {
    const doctorName = `${p.doctorId?.userId?.firstName} ${p.doctorId?.userId?.lastName}`.toLowerCase();
    const diagnosis = (p.diagnosis || '').toLowerCase();
    return doctorName.includes(searchTerm.toLowerCase()) || diagnosis.includes(searchTerm.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-700">
      {/* Premium Header */}
      <section className="bg-white rounded-[2.5rem] p-10 shadow-2xl shadow-blue-900/5 border border-slate-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full -mr-32 -mt-32 opacity-50 blur-3xl"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold uppercase tracking-widest">
              <FileText size={14} />
              Medical History
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">Prescriptions</h1>
            <p className="text-slate-500 font-medium max-w-md">
              Securely access and download your medical prescriptions issued by our certified specialists.
            </p>
          </div>
          
          <div className="flex gap-4 flex-wrap">
            <div className="bg-indigo-600 rounded-3xl p-6 text-white shadow-xl shadow-indigo-200 min-w-[140px]">
              <p className="text-indigo-100 text-[10px] font-black uppercase tracking-widest mb-1">Total Issued</p>
              <p className="text-3xl font-black">{totalCount}</p>
            </div>
            <div className="bg-amber-50 border-2 border-amber-100 rounded-3xl p-6 min-w-[140px]">
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">To Download</p>
              <p className="text-3xl font-black text-amber-700">{pendingCount}</p>
            </div>
            <div className="bg-emerald-50 border-2 border-emerald-100 rounded-3xl p-6 min-w-[140px]">
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-1">Downloaded</p>
              <p className="text-3xl font-black text-emerald-700">{downloadedCount}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Control Bar */}
      <section className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search by doctor or diagnosis..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-100 focus:border-indigo-600 outline-none transition-all font-medium text-slate-700"
          />
        </div>

        <div className="bg-slate-100/50 p-1.5 rounded-2xl flex gap-1 w-full md:w-auto overflow-x-auto no-scrollbar">
          {['all', 'pending', 'downloaded'].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${
                filter === status 
                  ? 'bg-white text-indigo-600 shadow-sm ring-1 ring-black/5' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {status === 'all' && `All (${totalCount})`}
              {status === 'pending' && `Pending (${pendingCount})`}
              {status === 'downloaded' && `Downloaded (${downloadedCount})`}
            </button>
          ))}
        </div>
      </section>

      {/* Vertical Prescription Feed */}
      <section className="space-y-4">
        {filter === 'pending' && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
            <p className="text-sm font-semibold text-amber-800">
              These prescriptions are pending download. Open each item and click PDF to save it.
            </p>
          </div>
        )}

        {filter === 'downloaded' && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <p className="text-sm font-semibold text-emerald-800">
              These prescriptions were downloaded successfully.
            </p>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white border border-slate-100 rounded-3xl p-6 animate-pulse flex items-center justify-between">
                <div className="flex gap-4">
                  <div className="w-16 h-16 bg-slate-100 rounded-2xl"></div>
                  <div className="space-y-2">
                    <div className="w-40 h-4 bg-slate-100 rounded"></div>
                    <div className="w-24 h-3 bg-slate-100 rounded"></div>
                  </div>
                </div>
                <div className="w-32 h-10 bg-slate-100 rounded-xl"></div>
              </div>
            ))}
          </div>
        ) : filteredPrescriptions.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-[2.5rem] p-20 text-center shadow-sm">
            <div className="bg-slate-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <FileText size={40} className="text-slate-200" />
            </div>
            <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-2 uppercase">No Records Found</h3>
            <p className="text-slate-500 font-medium">We couldn't find any prescriptions matching your criteria.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPrescriptions.map((p) => (
              <article 
                key={p._id}
                className={`bg-white border rounded-[2rem] transition-all duration-500 hover:shadow-2xl hover:shadow-indigo-900/5 group overflow-hidden ${
                  p.downloaded ? 'border-emerald-100' : 'border-amber-100'
                } ${
                  expandedId === p._id ? 'ring-2 ring-indigo-500 translate-x-2' : ''
                }`}
              >
                <div className="p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  {/* Doctor Info */}
                  <div className="flex items-center gap-5">
                    <div className={`h-20 w-20 rounded-3xl flex items-center justify-center text-2xl font-black transition-all duration-500 ${
                      expandedId === p._id ? 'bg-indigo-600 text-white rotate-6' : 'bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600'
                    }`}>
                      {p.doctorId?.userId?.firstName?.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest bg-indigo-50 px-2 py-0.5 rounded-lg">
                          Dr. Expert
                        </span>
                        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg inline-flex items-center gap-1 ${
                          p.downloaded
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}>
                          {p.downloaded ? <CheckCircle2 size={10} /> : <AlertCircle size={10} />}
                          {p.downloaded ? 'Downloaded' : 'Pending'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                          <Clock size={10} />
                          {new Date(p.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                      <h3 className="text-xl font-black text-slate-900 leading-tight">
                        Dr. {p.doctorId?.userId?.firstName} {p.doctorId?.userId?.lastName}
                      </h3>
                      <p className="text-sm font-bold text-slate-400">
                        {p.doctorId?.specialization || 'Consultant Physician'}
                      </p>
                    </div>
                  </div>

                  {/* Diagnosis Component */}
                  <div className="hidden lg:block flex-1 max-w-xs px-8 border-x border-slate-50">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Diagnosis</p>
                    <p className="text-sm font-bold text-slate-700 truncate capitalize">
                      {p.diagnosis || 'Standard Checkup'}
                    </p>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setExpandedId(expandedId === p._id ? null : p._id)}
                      className={`flex items-center gap-2 px-6 py-4 rounded-2xl text-sm font-black transition-all ${
                        expandedId === p._id 
                          ? 'bg-slate-900 text-white' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {expandedId === p._id ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                      Details
                    </button>
                    
                    <button
                      onClick={() => downloadPrescription(p._id)}
                      className={`flex items-center gap-2 px-6 py-4 rounded-2xl text-sm font-black shadow-xl transition-all active:scale-95 group ${
                        p.downloaded
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-100'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100'
                      }`}
                    >
                      <Download size={18} className="group-hover:translate-y-0.5 transition-transform" />
                      {p.downloaded ? 'Re-download' : 'Download PDF'}
                    </button>
                  </div>
                </div>

                {/* Expanded Details Panel */}
                {expandedId === p._id && (
                  <div className="bg-slate-50 border-t border-slate-100 p-8 grid md:grid-cols-3 gap-8 animate-in slide-in-from-top-4 duration-500">
                    <div className="space-y-6">
                      <div>
                        <h4 className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase tracking-widest mb-4">
                          <Pill size={16} className="text-indigo-600" />
                          Prescribed Medication
                        </h4>
                        <div className="space-y-3">
                          {(p.medicines || []).map((med, idx) => (
                            <div key={idx} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm">
                              <div className="flex justify-between items-start mb-3">
                                <p className="font-black text-slate-900">{med.name}</p>
                                <span className="bg-indigo-50 text-indigo-600 text-[10px] font-black px-3 py-1 rounded-full uppercase">
                                  {med.dosage}
                                </span>
                              </div>
                              <div className="flex gap-4 text-xs font-bold text-slate-500">
                                <div className="flex items-center gap-1">
                                  <Clock size={12} />
                                  {med.duration}
                                </div>
                                {med.frequency && (
                                  <div className="flex items-center gap-1 capitalize">
                                    <Activity size={12} />
                                    {med.frequency}
                                  </div>
                                )}
                              </div>
                              {med.instructions && (
                                <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-slate-50 italic">
                                  " {med.instructions} "
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      {p.appointmentId && (
                        <div>
                          <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-4">Appointment Details</h4>
                          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-3">
                            <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Date</p>
                              <p className="text-sm font-bold text-slate-700">
                                {new Date(p.appointmentId.appointmentDate).toLocaleDateString(undefined, { 
                                  weekday: 'long', 
                                  year: 'numeric', 
                                  month: 'long', 
                                  day: 'numeric' 
                                })}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Time</p>
                              <p className="text-sm font-bold text-slate-700">
                                {p.appointmentId.timeSlot?.startTime} - {p.appointmentId.timeSlot?.endTime}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Reason</p>
                              <p className="text-sm font-bold text-slate-700 capitalize">{p.appointmentId.reason}</p>
                            </div>
                            {p.appointmentId.type && (
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Type</p>
                                <span className="bg-blue-50 text-blue-600 text-[10px] font-bold px-3 py-1.5 rounded-full capitalize">
                                  {p.appointmentId.type}
                                </span>
                              </div>
                            )}
                            {p.appointmentId.symptoms && p.appointmentId.symptoms.length > 0 && (
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Symptoms</p>
                                <div className="flex flex-wrap gap-2">
                                  {p.appointmentId.symptoms.map((symptom, idx) => (
                                    <span key={idx} className="bg-amber-50 text-amber-700 text-[10px] font-bold px-2.5 py-1 rounded-full capitalize">
                                      {symptom}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {p.diagnosis && (
                         <div>
                          <h4 className="text-xs font-black text-slate-900 uppercase tracking-widest mb-4">Final Diagnosis</h4>
                          <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm text-sm font-medium text-slate-700 leading-relaxed capitalize">
                            {p.diagnosis}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-6">
                      {p.notes && (
                        <div>
                          <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 italic">Physician Remarks</h4>
                          <div className="bg-blue-900 text-blue-50 rounded-2xl p-6 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl"></div>
                            <p className="relative z-10 text-sm leading-relaxed font-medium italic">
                              "{p.notes}"
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Footer Info */}
      <footer className="text-center pt-8 pb-12">
        <p className="text-xs font-black text-slate-300 uppercase tracking-[0.3em]">
          End of Prescription Records
        </p>
      </footer>
    </div>
  );
};

export default PatientPrescriptions;
