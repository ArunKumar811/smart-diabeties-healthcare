const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  toggleUserStatus,
  getAllAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
  getAllDoctors,
  getDoctorById,
  updateDoctor,
  getAllPatients,
  getPatientById,
  updatePatient,
  getAllAppointments,
  updateAppointmentStatus,
  getAllBillings,
  getBillingInsights,
  createBilling,
  updateBilling,
  sendBillingReminderEmail,
  generateReports, // Verified match with controller
  checkEmailExists
} = require('../controllers/adminController');

const patientController = require('../controllers/patientController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/roleCheck');

// Apply middleware
router.use(protect);
router.use(authorizeRoles('admin'));

// Routes
router.get('/dashboard', getDashboardStats);

router.route('/users').get(getAllUsers).post(createUser);
router.route('/users/:id').put(updateUser).delete(deleteUser);
router.patch('/users/:id/toggle-status', toggleUserStatus);

router.route('/admins').get(getAllAdmins).post(createAdmin);
router.route('/admins/:id').put(updateAdmin).delete(deleteAdmin);

router.get('/doctors', getAllDoctors);
router.get('/doctors/:id', getDoctorById);
router.put('/doctors/:id', updateDoctor);

router.get('/patients', getAllPatients);
router.get('/patients/search', patientController.searchPatients);
router.get('/patients/:id', getPatientById);
router.put('/patients/:id', updatePatient);

// These use patientController
router.get('/patients/:id/timeline', patientController.getPatientTimeline);
router.get('/lab-reports/:recordId/preview', patientController.getLabReportPreview);

router.get('/appointments', getAllAppointments);
router.patch('/appointments/:id/status', updateAppointmentStatus);

router.route('/billings').get(getAllBillings).post(createBilling);
router.get('/billings/insights', getBillingInsights);
router.put('/billings/:id', updateBilling);
router.post('/billings/:id/remind', sendBillingReminderEmail);

router.get('/check-email', checkEmailExists);
router.get('/reports', generateReports); // Should work now!

module.exports = router;
