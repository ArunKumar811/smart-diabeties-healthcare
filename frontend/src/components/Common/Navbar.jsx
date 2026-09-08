import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';

const Navbar = ({ onMenuClick }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <nav className="bg-white sticky top-0 z-40 border-b border-gray-100 shadow-sm">
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20">
          <div className="flex items-center gap-4">
            {/* Mobile menu button */}
            <button
              onClick={onMenuClick}
              className="md:hidden p-2 rounded-xl text-gray-600 hover:text-white hover:bg-blue-600 transition-colors"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200 group-hover:scale-105 transition-transform duration-200">
                <span className="text-2xl">🏥</span>
              </div>
              <div className="hidden sm:block">
                <h1 className="text-xl font-bold text-slate-800 tracking-tight leading-none mb-1">Smart Healthcare</h1>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.2em]">Medical Excellence</p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-sm font-bold text-slate-800">
                {user?.firstName} {user?.lastName}
              </span>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                {user?.role}
              </span>
            </div>
            
            <div className="relative group">
              <div className="w-11 h-11 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold border-2 border-white shadow-md group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                {(user?.firstName?.charAt(0) || 'U')}{(user?.lastName?.charAt(0) || '')}
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all duration-200 shadow-md shadow-slate-200 active:scale-95"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
