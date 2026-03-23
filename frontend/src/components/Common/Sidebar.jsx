import React, { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import {
  HeartPulse, User, Users, Calendar, Clock,
  FileText, Activity, CreditCard, LayoutDashboard,
  ShieldCheck, PieChart, ClipboardList, Stethoscope, Menu, X
} from 'lucide-react';
import './Sidebar.css';

const Sidebar = ({ isOpen, onClose }) => {
  const { user } = useContext(AuthContext);

  if (!user) return null;

  const getMenuItems = () => {
    const role = user.role;

    if (role === 'admin') {
      return [
        { path: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { path: '/admin/doctors', label: 'Doctors', icon: <Stethoscope size={20} /> },
        { path: '/admin/doctor-schedule', label: 'Doctor Schedule', icon: <Clock size={20} /> },
        { path: '/admin/patients', label: 'Patients', icon: <Users size={20} /> },
        { path: '/admin/appointments', label: 'Appointments', icon: <Calendar size={20} /> },
        { path: '/admin/admins', label: 'Admins', icon: <ShieldCheck size={20} /> },
        { path: '/admin/billing', label: 'Billing', icon: <CreditCard size={20} /> },
        { path: '/admin/users', label: 'Users', icon: <User size={20} /> },
        { path: '/admin/reports', label: 'Reports', icon: <PieChart size={20} /> }
      ];
    }

    if (role === 'doctor') {
      return [
        { path: '/doctor/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { path: '/doctor/appointments', label: 'Appointments', icon: <Calendar size={20} /> },
        { path: '/doctor/review-queue', label: 'Review Queue', icon: <ClipboardList size={20} /> },
        { path: '/doctor/schedule', label: 'Schedule', icon: <Clock size={20} /> },
        { path: '/doctor/patients-medical-records', label: 'Medical Records', icon: <FileText size={20} /> },
        { path: '/doctor/prescriptions', label: 'Prescriptions', icon: <HeartPulse size={20} /> },
        { path: '/doctor/profile', label: 'Profile', icon: <User size={20} /> }
      ];
    }

    if (role === 'patient') {
      return [
        { path: '/patient/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} /> },
        { path: '/patient/book-appointment', label: 'Book Appointment', icon: <Calendar size={20} /> },
        { path: '/patient/appointments', label: 'Appointment History', icon: <Clock size={20} /> },
        { path: '/patient/health-data', label: 'Health Data', icon: <Activity size={20} /> },
        { path: '/patient/medical-history', label: 'Medical History', icon: <FileText size={20} /> },
        { path: '/patient/prescriptions', label: 'Prescriptions', icon: <HeartPulse size={20} /> },
        { path: '/patient/billing', label: 'Billing', icon: <CreditCard size={20} /> },
        { path: '/patient/profile', label: 'Profile', icon: <User size={20} /> }
      ];
    }

    return [];
  };

  return (
    <>
      {isOpen && <div className="sidebar-overlay" onClick={onClose} />}

      <aside className={`sidebar ${isOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="sidebar-close-btn">
          <button onClick={onClose}>x</button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-nav-items">
            {getMenuItems().map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => window.innerWidth < 768 && onClose()}
                className={({ isActive }) =>
                  `sidebar-nav-link ${isActive ? 'sidebar-nav-link-active' : 'sidebar-nav-link-inactive'}`
                }
              >
                <span className="sidebar-nav-link-icon">{item.icon}</span>
                <span className="sidebar-nav-link-text">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
