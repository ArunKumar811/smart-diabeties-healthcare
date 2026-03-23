const express = require('express');
const router = express.Router();
const {
  getDashboard,
  getMyAppointments,
  updateAppointmentStatus,
  getPatients,
  getPatientRecords,
  createMedicalRecord,
  updateMedicalRecord,
  createPrescription,
  getAppointmentPrescriptions,
  createAppointmentPrescription,
  updatePrescription,
  deletePrescription,
  downloadPrescriptionPdf,
  sendPrescriptionToPatient,
  getMyPrescriptions,
  getPrescriptionAccessStatus,
  updateSchedule,
  getWeeklySchedule,
  getPatientInfo,
  getProfile,
  updateProfile
} = require('../controllers/doctorController');
const patientController = require('../controllers/patientController');
const { protect } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/roleCheck');

// Apply middleware
router.use(protect);
router.use(authorizeRoles('doctor'));

router.get('/dashboard', getDashboard);
router.get('/appointments', getMyAppointments);
router.patch('/appointments/:id/status', updateAppointmentStatus);
router.get('/appointments/:appointmentId/prescriptions', getAppointmentPrescriptions);
router.post('/appointments/:appointmentId/prescriptions', createAppointmentPrescription);
router.get('/patient/:patientId', getPatientInfo);
router.get('/patients', getPatients);
router.get('/patients/:patientId/records', getPatientRecords);

// Doctor access to a patient's timeline and lab report previews
router.get('/patients/search', patientController.searchPatients);
router.get('/patients/:id/timeline', patientController.getPatientTimeline);
router.get('/lab-reports/:recordId/preview', patientController.getLabReportPreview);

router.post('/medical-records', createMedicalRecord);
router.put('/medical-records/:id', updateMedicalRecord);

router.post('/prescriptions', createPrescription);
router.get('/prescriptions', getMyPrescriptions);
router.patch('/prescriptions/:prescriptionId', updatePrescription);
router.delete('/prescriptions/:prescriptionId', deletePrescription);
router.get('/prescriptions/:prescriptionId/download', downloadPrescriptionPdf);
router.post('/prescriptions/:prescriptionId/send', sendPrescriptionToPatient);
router.get('/prescription-access-status', getPrescriptionAccessStatus);

router.put('/schedule', updateSchedule);
router.get('/weekly-schedule', getWeeklySchedule);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);

module.exports = router;
