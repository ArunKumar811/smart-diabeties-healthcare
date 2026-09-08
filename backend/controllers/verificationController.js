const Prescription = require('../models/Prescription');
const OTPVerification = require('../models/OTPVerification');
const Patient = require('../models/Patient');

// Public summary check for pharmacists before OTP flow
const getPrescriptionSummary = async (req, res) => {
  try {
    const { prescriptionId } = req.params;
    if (!prescriptionId) return res.status(400).json({ message: 'prescriptionId is required' });

    const prescription = await Prescription.findOne({ prescriptionId })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } });

    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    const now = new Date();
    const isExpired = prescription.validUntil ? now > new Date(prescription.validUntil) : false;

    return res.json({
      prescriptionId: prescription.prescriptionId,
      issuedAt: prescription.createdAt,
      validUntil: prescription.validUntil || null,
      status: isExpired || !prescription.isActive ? 'inactive' : 'active',
      doctor: {
        name: `Dr. ${prescription.doctorId?.userId?.firstName || ''} ${prescription.doctorId?.userId?.lastName || ''}`.trim(),
        licenseNumber: prescription.doctorLicenseNumber || null
      },
      patient: {
        name: `${prescription.patientId?.userId?.firstName || ''} ${prescription.patientId?.userId?.lastName || ''}`.trim()
      },
      medicationCount: Array.isArray(prescription.medications) ? prescription.medications.length : 0,
      medications: prescription.medications || [],
      instructions: prescription.instructions || '',
      notes: prescription.notes || '',
      otpRequiredForFullDetails: false
    });
  } catch (err) {
    console.error('Get prescription summary error:', err);
    res.status(500).json({ message: err.message });
  }
};

// Request OTP for prescription verification (pharmacy flow)
const requestPrescriptionOTP = async (req, res) => {
  try {
    const { prescriptionId } = req.body; // expects string like PRX000004
    if (!prescriptionId) return res.status(400).json({ message: 'prescriptionId is required' });

    const prescription = await Prescription.findOne({ prescriptionId }).populate('patientId');
    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    const patient = await Patient.findById(prescription.patientId).populate('userId');
    if (!patient || !patient.userId) return res.status(404).json({ message: 'Patient contact not found' });

    // Create OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    const doc = await OTPVerification.create({ prescriptionId: prescription._id, patientId: patient._id, otp, expiresAt });

    // For demo purposes we log the OTP server-side. In real system, send via SMS/email.
    console.log(`Prescription OTP for ${prescriptionId} -> ${otp} (expires ${expiresAt.toISOString()})`);

    // Mask contact
    const email = patient.userId.email || '';
    const phone = patient.userId.phone || '';
    const maskedEmail = email ? `${email[0]}***${email.split('@')[1]}` : null;
    const maskedPhone = phone ? `+***${phone.slice(-4)}` : null;

    res.json({ verificationId: doc._id, contact: { email: maskedEmail, phone: maskedPhone } });
  } catch (err) {
    console.error('Request OTP error:', err);
    res.status(500).json({ message: err.message });
  }
};

// Confirm OTP
const confirmPrescriptionOTP = async (req, res) => {
  try {
    const { verificationId, otp } = req.body;
    if (!verificationId || !otp) return res.status(400).json({ message: 'verificationId and otp required' });

    const record = await OTPVerification.findById(verificationId).populate('prescriptionId');
    if (!record) return res.status(404).json({ message: 'Verification record not found' });
    if (record.verified) return res.status(400).json({ message: 'Already verified' });
    if (new Date() > new Date(record.expiresAt)) return res.status(410).json({ message: 'OTP expired' });
    if (record.otp !== String(otp)) return res.status(401).json({ message: 'Invalid OTP' });

    record.verified = true;
    await record.save();

    // Return prescription summary for pharmacist to view
    const prescription = await Prescription.findById(record.prescriptionId)
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName phone email' } });

    res.json({ message: 'OTP verified', prescription });
  } catch (err) {
    console.error('Confirm OTP error:', err);
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  getPrescriptionSummary,
  requestPrescriptionOTP,
  confirmPrescriptionOTP
};
