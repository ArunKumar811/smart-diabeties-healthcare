const express = require('express');
const router = express.Router();
const {
  getPrescriptionSummary,
  requestPrescriptionOTP,
  confirmPrescriptionOTP
} = require('../controllers/verificationController');

// Public: quick summary check by prescription ID (for pharmacy counter workflow)
router.get('/prescription/:prescriptionId/summary', getPrescriptionSummary);
// Public: pharmacist enters prescription ID to request OTP
router.post('/prescription/request-otp', requestPrescriptionOTP);
// Public: confirm OTP
router.post('/prescription/confirm-otp', confirmPrescriptionOTP);

module.exports = router;
