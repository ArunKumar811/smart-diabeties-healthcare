const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getAllDoctors,
  bookAppointment,
  checkDoctorAvailability,
  getMyAppointments,
  cancelAppointment,
  createMedicalRecord,
  getMyMedicalRecords,
  getMyPrescriptions,
  getMyBills,
  updateProfile,
  getProfile,
  addHealthData,
  getHealthData,
  markPrescriptionDownloaded,
  downloadPrescription
} = require('../controllers/patientController');
const { getDoctorWeeklySchedule } = require('../controllers/doctorController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/roleCheck');

// Public route - get doctor weekly schedule (for booking view)
router.get('/doctors/:id/weekly-schedule', getDoctorWeeklySchedule);

// Apply middleware
router.use(protect);
router.use(authorizeRoles('patient'));

router.get('/dashboard', getDashboard);
router.get('/doctors', getAllDoctors);
router.get('/doctors/:id/availability', checkDoctorAvailability);

router.post('/appointments', bookAppointment);
router.get('/appointments', getMyAppointments);
router.patch('/appointments/:id/cancel', cancelAppointment);

router.post('/health-data', addHealthData);
router.get('/health-data', getHealthData);

router.post('/medical-records', createMedicalRecord);
router.get('/medical-records', getMyMedicalRecords);
router.get('/prescriptions', getMyPrescriptions);
router.patch('/prescriptions/:prescriptionId/mark-downloaded', markPrescriptionDownloaded);
router.get('/prescriptions/:prescriptionId/download', downloadPrescription);
router.get('/prescriptions/export', require('../controllers/patientController').exportPrescriptionsPDF);
router.get('/bills', getMyBills);
router.put('/profile', updateProfile);
router.get('/profile', getProfile);

module.exports = router;
