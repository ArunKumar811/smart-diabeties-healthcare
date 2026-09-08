import React, { useEffect, useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AuthContext } from '../../context/AuthContext';

const OAuthCallback = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { loginWithToken } = useContext(AuthContext);

  useEffect(() => {
    const hash = location.hash?.startsWith('#') ? location.hash.slice(1) : (location.hash || '');
    const params = new URLSearchParams(hash);
    const token = params.get('token');
    const error = params.get('error');

    const finish = async () => {
      if (error) {
        toast.error(decodeURIComponent(error));
        navigate('/login', { replace: true });
        return;
      }

      if (!token) {
        toast.error('OAuth login failed');
        navigate('/login', { replace: true });
        return;
      }

      try {
        const userData = await loginWithToken(token);
        toast.success('Login successful!');
        if (userData.role === 'admin') navigate('/admin/dashboard', { replace: true });
        else if (userData.role === 'doctor') navigate('/doctor/dashboard', { replace: true });
        else navigate('/patient/dashboard', { replace: true });
      } catch (e) {
        toast.error(e?.response?.data?.message || 'OAuth login failed');
        navigate('/login', { replace: true });
      }
    };

    finish();
  }, [location.hash, loginWithToken, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-600 via-blue-700 to-cyan-500 px-4">
      <div className="w-full max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl p-8 text-center">
        <h1 className="text-2xl font-extrabold text-slate-800">Signing you in…</h1>
        <p className="mt-2 text-sm text-slate-500">Please wait.</p>
      </div>
    </div>
  );
};

export default OAuthCallback;

