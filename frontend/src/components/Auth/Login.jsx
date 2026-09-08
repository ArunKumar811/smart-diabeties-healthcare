import React, { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import { toast } from 'react-toastify';

const Login = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    username: '', password: '', email: '', confirmPassword: '',
    role: 'patient', firstName: '', lastName: '', specialization: '',
    qualification: '', experience: '', licenseNumber: '', department: '',
    consultationFee: '', bloodGroup: '', emergencyContactName: '',
    emergencyContactRelationship: '', emergencyContactPhone: '',
  });

  const [loading, setLoading] = useState(false);
  const { login, register } = useContext(AuthContext);
  const navigate = useNavigate();
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const demoCredentials = {
    admin: { username: 'admin', password: 'admin123' },
    doctor: { username: 'doctor', password: 'doctor123' },
    patient: { username: 'patient', password: 'patient123' },
  };

  const toggleMode = (loginMode) => {
    setIsLogin(loginMode);
    setFormData({ ...formData, username: '', password: '' });
  };

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const fillDemoCredentials = (role) => {
    const creds = demoCredentials[role];
    setFormData({ ...formData, username: creds.username, password: creds.password });
    toast.info(`${role.toUpperCase()} credentials filled`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        const userData = await login(formData.username, formData.password);
        toast.success('Welcome back!');
        if (userData.role === 'admin') navigate('/admin/dashboard');
        else if (userData.role === 'doctor') navigate('/doctor/dashboard');
        else navigate('/patient/dashboard');
      } else {
        if (formData.password !== formData.confirmPassword) {
          setLoading(false);
          return toast.error('Passwords do not match');
        }
        await register({
          ...formData,
          experience: parseInt(formData.experience) || 0,
          consultationFee: parseFloat(formData.consultationFee) || 0
        });
        toast.success('Registration successful! Please login.');
        setIsLogin(true);
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  const startGoogleOAuth = () => {
    const redirect = `${window.location.origin}/oauth/callback`;
    window.location.href = `${API_URL}/auth/google?redirect=${encodeURIComponent(redirect)}`;
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-indigo-600 via-blue-700 to-cyan-500 py-6 px-4">
      {/* Main Glass Card */}
      <div className="w-full max-w-6xl bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl overflow-hidden flex flex-col lg:flex-row min-h-[650px]">
        
        {/* Left Side: Info (Hidden on Mobile) */}
        <div className="hidden lg:flex lg:w-1/2 bg-slate-900 p-12 text-white flex-col justify-between relative">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl"></div>
          
          <div>
            <div className="flex items-center space-x-3 mb-10">
              <div className="bg-blue-600 p-2 rounded-xl">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
              </div>
              <span className="text-2xl font-bold">SmartCare MS</span>
            </div>
            
            <h1 className="text-5xl font-extrabold leading-tight mb-6">
              Modern <br /> <span className="text-blue-400">Healthcare</span> <br /> Simplified.
            </h1>
            <p className="text-slate-400 text-lg">Manage appointments, records, and prescriptions in one secure place.</p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center space-x-3 text-sm text-slate-300">
              <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
              <span>Secure Data Encryption</span>
            </div>
            <div className="flex items-center space-x-3 text-sm text-slate-300">
              <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
              <span>24/7 Access to Medical Records</span>
            </div>
          </div>
        </div>

        {/* Right Side: Form */}
        <div className="w-full lg:w-1/2 p-6 sm:p-10 md:p-12 overflow-y-auto max-h-[90vh] lg:max-h-none">
          {/* Mobile Branding */}
          <div className="lg:hidden text-center mb-6">
            <h1 className="text-2xl font-bold text-blue-700">SmartCare MS</h1>
          </div>

          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-slate-800">{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
            <p className="text-slate-500 mt-2 text-sm">Fill in the details to access your portal</p>
          </div>

          {/* Toggle Buttons */}
          <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-8">
            <button onClick={() => toggleMode(true)} className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${isLogin ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Login</button>
            <button onClick={() => toggleMode(false)} className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${!isLogin ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Register</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="grid grid-cols-2 gap-4">
                  <input name="firstName" placeholder="First Name" onChange={handleChange} required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
                  <input name="lastName" placeholder="Last Name" onChange={handleChange} required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <input name="email" type="email" placeholder="Email Address" onChange={handleChange} required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
                
                <select name="role" value={formData.role} onChange={handleChange} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="patient">Register as Patient</option>
                  <option value="doctor">Register as Doctor</option>
                </select>

                {formData.role === 'doctor' ? (
                  <div className="p-4 bg-blue-50 rounded-2xl space-y-3 border border-blue-100">
                    <input name="specialization" placeholder="Specialization (e.g. Cardiology)" onChange={handleChange} className="w-full px-4 py-2 bg-white border rounded-lg" />
                    <div className="grid grid-cols-2 gap-2">
                      <input name="experience" type="number" placeholder="Years Exp." onChange={handleChange} className="w-full px-4 py-2 bg-white border rounded-lg" />
                      <input name="consultationFee" type="number" placeholder="Fee ($)" onChange={handleChange} className="w-full px-4 py-2 bg-white border rounded-lg" />
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-green-50 rounded-2xl space-y-3 border border-green-100">
                    <select name="bloodGroup" onChange={handleChange} className="w-full px-4 py-2 bg-white border rounded-lg">
                      <option value="">Select Blood Group</option>
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map(bg => <option key={bg} value={bg}>{bg}</option>)}
                    </select>
                    <input name="emergencyContactPhone" placeholder="Emergency Contact Phone" onChange={handleChange} className="w-full px-4 py-2 bg-white border rounded-lg" />
                  </div>
                )}
              </div>
            )}

            <div className="relative">
              <input name="username" value={formData.username} placeholder="Username" onChange={handleChange} required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>

            <div className="relative">
              <input name="password" value={formData.password} type="password" placeholder="Password" onChange={handleChange} required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>

            {!isLogin && (
              <input name="confirmPassword" type="password" placeholder="Confirm Password" onChange={handleChange} required className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
            )}

            <button type="submit" disabled={loading} className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-all active:scale-[0.98] disabled:bg-slate-400">
              {loading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Create Account')}
            </button>

            {isLogin && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-px bg-slate-200 flex-1" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">or</span>
                  <div className="h-px bg-slate-200 flex-1" />
                </div>
                <button
                  type="button"
                  onClick={startGoogleOAuth}
                  disabled={loading}
                  className="w-full py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl shadow-sm transition-all active:scale-[0.98] disabled:bg-slate-100 disabled:text-slate-400"
                >
                  Continue with Google
                </button>
              </div>
            )}

            {isLogin ? (
              <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                <p className="text-sm text-slate-600 mb-6">
                  Don't have an account? <button type="button" onClick={() => toggleMode(false)} className="text-blue-600 font-bold hover:underline">Register</button>
                </p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Demo Access</p>
                <div className="grid grid-cols-3 gap-2">
                  {['admin', 'doctor', 'patient'].map((role) => (
                    <button key={role} type="button" onClick={() => fillDemoCredentials(role)} className="py-2 text-[10px] font-bold border rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all uppercase">
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-center text-sm text-slate-600 mt-4">
                Already registered? <button type="button" onClick={() => toggleMode(true)} className="text-blue-600 font-bold hover:underline">Login here</button>
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
