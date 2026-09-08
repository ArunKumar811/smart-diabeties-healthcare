import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/Common/ProtectedRoute';
import Navbar from './components/Common/Navbar';
import Sidebar from './components/Common/Sidebar';

// Auth Pages
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';

// Home Page
import Home from './pages/Home';
import Unauthorized from './pages/Common/Unauthorized';
import OAuthCallback from './pages/Common/OAuthCallback';
import PharmacyVerify from './pages/Common/PharmacyVerify';

// Admin Pages
import AdminDashboard from './pages/Admin/AdminDashboard';
import DoctorManagement from './pages/Admin/DoctorManagement';
import AdminDoctorSchedule from './pages/Admin/DoctorSchedule';
import PatientManagement from './pages/Admin/PatientManagement';
import AppointmentManagement from './pages/Admin/AppointmentManagement';
import AdminManagement from './pages/Admin/AdminManagement';
import UserManagement from './pages/Admin/UserManagement';
import BillingManagement from './pages/Admin/BillingManagement';
import Reports from './pages/Admin/Reports';

// Doctor Pages
import DoctorLogin from './pages/Doctor/DoctorLogin';
import DoctorDashboard from './pages/Doctor/DoctorDashboard';
import DoctorAppointments from './pages/Doctor/DoctorAppointments';
import PatientMedicalRecord from './pages/Doctor/PatientMedicalRecord';
import DoctorPrescription from './pages/Doctor/DoctorPrescription';
import DoctorProfile from './pages/Doctor/DoctorProfile';
import DoctorSchedule from './pages/Doctor/DoctorSchedule';
import ConsultationNotes from './pages/Doctor/ConsultationNotes';
import DoctorNotifications from './pages/Doctor/DoctorNotifications';
import LabTestReview from './pages/Doctor/LabTestReview';
import PrescriptionManagement from './pages/Doctor/PrescriptionManagement';
import DoctorReviewQueue from './pages/Doctor/DoctorReviewQueue';
import BillingDashboard from './pages/Doctor/BillingDashboard';

// Patient Pages
import PatientRegister from './pages/Patient/PatientRegister';
import PatientLogin from './pages/Patient/PatientLogin';
import PatientDashboard from './pages/Patient/PatientDashboard';
import BookAppointment from './pages/Patient/BookAppointment.jsx';
import AppointmentHistory from './pages/Patient/AppointmentHistory';
import MedicalHistory from './pages/Patient/MedicalHistory';
import HealthDataEntry from './pages/Patient/HealthDataEntry';
import PatientBilling from './pages/Patient/PatientBilling';
import PatientProfile from './pages/Patient/PatientProfile';
import PatientPrescriptions from './pages/Patient/PatientPrescriptions';

import './App.css';

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Routes - No Navbar/Sidebar */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/oauth/callback" element={<OAuthCallback />} />
          <Route path="/register" element={<Register />} />
          <Route path="/patient/register" element={<PatientRegister />} />
          <Route path="/patient/login" element={<PatientLogin />} />
          <Route path="/doctor/login" element={<DoctorLogin />} />
          <Route path="/verify-prescription" element={<PharmacyVerify />} />

          {/* All Other Routes with Navbar/Sidebar Layout */}
          <Route
            path="/*"
            element={
              <div className="min-h-screen flex flex-col bg-gray-900 md:bg-gradient-to-br md:from-gray-900 md:to-blue-900 lg:to-blue-800">
                <Navbar onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
                <div className="relative flex flex-1 overflow-hidden">
                  <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
                  <main className="flex-1 min-h-0 overflow-y-auto md:ml-80 bg-gray-50 md:bg-gradient-to-br md:from-gray-100 md:to-blue-50 lg:to-green-50">
                    <div className="p-4 md:p-6 lg:p-8 min-h-full">
                      <Routes>
                        {/* Admin Routes */}
                        <Route
                          path="/admin/dashboard"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <AdminDashboard />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/doctors"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <DoctorManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/doctor-schedule"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <AdminDoctorSchedule />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/patients"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <PatientManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/appointments"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <AppointmentManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/admins"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <AdminManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/users"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <UserManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/billing"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <BillingManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/admin/reports"
                          element={
                            <ProtectedRoute allowedRoles={['admin']}>
                              <Reports />
                            </ProtectedRoute>
                          }
                        />

                        {/* Doctor Routes */}
                        <Route
                          path="/doctor/dashboard"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorDashboard />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/billing"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <BillingDashboard />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/appointments"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorAppointments />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/patients-medical-records"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <PatientMedicalRecord />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/patients-medical-records/:patientId"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <PatientMedicalRecord />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/prescriptions"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorPrescription />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/prescriptions/:patientId"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorPrescription />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/profile"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorProfile />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/schedule"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorSchedule />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/consultations/:appointmentId"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <ConsultationNotes />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/notifications"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorNotifications />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/lab-tests/:patientId"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <LabTestReview />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/records/:patientId/lab-tests"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <LabTestReview />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/appointments/:appointmentId/prescriptions"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <PrescriptionManagement />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/doctor/review-queue"
                          element={
                            <ProtectedRoute allowedRoles={['doctor']}>
                              <DoctorReviewQueue />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/unauthorized"
                          element={<Unauthorized />}
                        />

                        {/* Patient Routes */}
                        <Route
                          path="/patient/dashboard"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <PatientDashboard />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/book-appointment"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <BookAppointment />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/appointments"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <AppointmentHistory />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/medical-history"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <MedicalHistory />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/prescriptions"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <PatientPrescriptions />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/health-data"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <HealthDataEntry />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/billing"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <PatientBilling />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/patient/profile"
                          element={
                            <ProtectedRoute allowedRoles={['patient']}>
                              <PatientProfile />
                            </ProtectedRoute>
                          }
                        />

                        {/* Default Route */}
                        <Route path="*" element={<Navigate to="/patient/dashboard" replace />} />
                      </Routes>
                    </div>
                  </main>
                </div>
                <ToastContainer
                  position="top-right"
                  autoClose={3000}
                  hideProgressBar={false}
                  newestOnTop={false}
                  closeOnClick
                  rtl={false}
                  pauseOnFocusLoss
                  draggable
                  pauseOnHover
                  theme="colored"
                />
              </div>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
