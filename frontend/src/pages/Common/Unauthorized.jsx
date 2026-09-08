import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';

const Unauthorized = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-8 animate-in fade-in zoom-in duration-500">
        {/* Illustration/Icon */}
        <div className="relative inline-block">
          <div className="absolute inset-0 bg-red-500 blur-3xl opacity-20 animate-pulse"></div>
          <div className="relative bg-white rounded-3xl p-8 border border-red-100 shadow-2xl">
            <ShieldAlert size={80} className="text-red-500 mx-auto" />
          </div>
        </div>

        {/* Text Content */}
        <div className="space-y-4">
          <h1 className="text-4xl font-black text-slate-900 tracking-tight leading-tight">
            Access Denied
          </h1>
          <p className="text-slate-500 font-medium text-lg leading-relaxed">
            Oops! It seems you don't have the required permissions to access this high-security area of the medical system.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 px-8 py-3.5 bg-slate-100 text-slate-700 rounded-2xl font-bold hover:bg-slate-200 transition-all active:scale-95 group"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            Go Back
          </button>
          
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-8 py-3.5 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-xl shadow-indigo-200 transition-all active:scale-95 group border-b-4 border-indigo-800"
          >
            <Home size={18} />
            Dashboard
          </button>
        </div>

        {/* Footer/Contact */}
        <div className="pt-8 border-t border-slate-100">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em]">
            Smart Healthcare Security Protocol
          </p>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;
