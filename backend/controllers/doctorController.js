const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const MedicalRecord = require('../models/MedicalRecord');
const Prescription = require('../models/Prescription');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const { generatePrescriptionPdfBuffer } = require('../utils/prescriptionPdf');

// @desc    Get doctor dashboard
// @route   GET /api/doctor/dashboard
// @access  Private/Doctor
const getDashboard = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayAppointments = await Appointment.countDocuments({
      doctorId: doctor._id,
      appointmentDate: { $gte: today, $lt: tomorrow },
      status: { $nin: ['cancelled'] }
    });

    const totalPatients = await Appointment.distinct('patientId', { 
      doctorId: doctor._id 
    });

    const upcomingAppointments = await Appointment.find({
      doctorId: doctor._id,
      appointmentDate: { $gte: new Date() },
      status: 'pending'
    })
    .populate({
      path: 'patientId',
      populate: { path: 'userId', select: 'firstName lastName phone' }
    })
    .sort({ appointmentDate: 1 })
    .limit(5);

    res.json({
      stats: {
        todayAppointments,
        totalPatients: totalPatients.length,
        upcomingAppointments: upcomingAppointments.length
      },
      upcomingAppointments
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all appointments for doctor
// @route   GET /api/doctor/appointments
// @access  Private/Doctor
const getMyAppointments = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const { status, date } = req.query;
    
    let query = { doctorId: doctor._id };

    if (status === 'review') {
      query.status = 'pending';
      query.appointmentDate = { $lt: new Date() };
    } else if (status === 'reviewed') {
      query.status = { $in: ['reviewed', 'completed'] };
    } else if (status) {
      query.status = status;
    }
    if (date) {
      // Parse date string (YYYY-MM-DD) correctly
      const [year, month, day] = date.split('-').map(Number);
      const startDate = new Date(year, month - 1, day, 0, 0, 0, 0);
      const endDate = new Date(year, month - 1, day, 23, 59, 59, 999);
      query.appointmentDate = { $gte: startDate, $lte: endDate };
    }

    const appointments = await Appointment.find(query)
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName phone email' }
      })
      .sort({ appointmentDate: 1 });

    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update appointment status
// @route   PATCH /api/doctor/appointments/:id/status
// @access  Private/Doctor
const updateAppointmentStatus = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const { status, notes, reviewed } = req.body;

    const update = {};
    if (notes !== undefined) update.notes = notes;

    // If doctor marks appointment as reviewed, consider it completed and set end time
    if (reviewed === true || status === 'reviewed') {
      update.status = 'reviewed';
      update.reviewedAt = new Date();
      update.appointmentEndTime = new Date();
    } else if (status) {
      update.status = status;
    }

    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.id, doctorId: doctor._id },
      update,
      { new: true }
    );

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.json({ message: 'Appointment updated successfully', appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get patient info
// @route   GET /api/doctor/patient/:patientId
// @access  Private/Doctor
const getPatientInfo = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.patientId)
      .populate('userId', '-password');

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get patient medical records
// @route   GET /api/doctor/patients/:patientId/records
// @access  Private/Doctor
const getPatientRecords = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.patientId)
      .populate('userId', '-password');

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const medicalRecords = await MedicalRecord.find({
      patientId: patient._id 
    })
    .populate({
      path: 'doctorId',
      populate: { path: 'userId', select: 'firstName lastName' }
    })
    .sort({ visitDate: -1 });

    // Include patient self-submitted health-data entries in doctor history view
    // so previous records are visible even before doctor review.
    const healthDataEntries = Array.isArray(patient.healthData)
      ? patient.healthData.map((entry) => ({
          _id: entry._id,
          patientId: patient._id,
          doctorId: null,
          visitDate: entry.testDate || entry.date,
          createdAt: entry.date || entry.testDate || new Date(),
          chiefComplaint: 'Patient-submitted glucose monitoring update',
          diagnosis: 'Pending doctor review',
          symptoms: [],
          vitalSigns: {},
          glucoseMonitoring: {
            testDate: entry.testDate,
            fastingPlasmaGlucose: entry.fastingPlasmaGlucose,
            postprandialGlucose: entry.postprandialGlucose,
            randomBloodGlucose: entry.randomBloodGlucose,
            hba1c: entry.hba1c,
            serumInsulin: entry.serumInsulin,
            ogttResult: entry.ogttResult,
            age: entry.age,
            gender: entry.gender,
            remarks: entry.remarks
          },
          imageUrl: entry.imageUrl,
          notes: entry.remarks,
          sourceType: 'patient_health_data'
        }))
      : [];

    const mergedMedicalRecords = [...medicalRecords, ...healthDataEntries]
      .sort((a, b) => new Date(b.visitDate || b.createdAt || 0) - new Date(a.visitDate || a.createdAt || 0));

    const prescriptions = await Prescription.find({ 
      patientId: patient._id 
    })
    .populate({
      path: 'doctorId',
      populate: { path: 'userId', select: 'firstName lastName' }
    })
    .sort({ createdAt: -1 });

    res.json({
      patient,
      medicalRecords: mergedMedicalRecords,
      prescriptions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create medical record
// @route   POST /api/doctor/medical-records
// @access  Private/Doctor
const createMedicalRecord = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    const { patientId, chiefComplaint, diagnosis } = req.body;

    // Validate required fields before creating the record
    const missing = [];
    if (!patientId) missing.push('patientId');
    if (!chiefComplaint) missing.push('chiefComplaint');
    if (!diagnosis) missing.push('diagnosis');

    if (missing.length > 0) {
      return res.status(400).json({ message: `Missing required fields: ${missing.join(', ')}` });
    }

    // Ensure the patient exists
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const medicalRecord = await MedicalRecord.create({
      ...req.body,
      doctorId: doctor._id
    });

    // Link medical record to patient document for quick access
    await Patient.findByIdAndUpdate(patientId, {
      $push: { visits: medicalRecord._id }
    }).catch(err => console.warn('Failed to push visit to patient:', err.message));

    // If there are labTests in the record, convert sugar-related tests
    // into structured labReports entries on the patient document
    if (medicalRecord.labTests && medicalRecord.labTests.length > 0) {
      try {
        // Build tests map by normalizing test names
        const tests = {
          fbs: {},
          ppbs: {},
          rbs: {},
          hba1c: {}
        };

        medicalRecord.labTests.forEach(t => {
          const name = (t.testName || '').toLowerCase();
          const value = t.result !== undefined ? parseFloat(String(t.result).replace(/[^0-9.\-]/g, '')) : undefined;
          if (!value && value !== 0) return;

          if (name.includes('fast') || name.includes('fbs') || name.includes('fasting')) {
            tests.fbs = { result: value, unit: t.unit || 'mg/dL', referenceRange: t.normalRange || '70-99' };
          } else if (name.includes('post') || name.includes('ppbs') || name.includes('postprandial')) {
            tests.ppbs = { result: value, unit: t.unit || 'mg/dL', referenceRange: t.normalRange || '<140' };
          } else if (name.includes('random') || name.includes('rbs')) {
            tests.rbs = { result: value, unit: t.unit || 'mg/dL', referenceRange: t.normalRange || '<140' };
          } else if (name.includes('hba1c') || name.includes('a1c')) {
            tests.hba1c = { result: value, unit: t.unit || '%', referenceRange: t.normalRange || '<5.7' };
          }
        });

        // Only push if at least one sugar test was mapped
        const hasSugar = Object.values(tests).some(obj => obj && Object.keys(obj).length > 0);
        if (hasSugar) {
          const doctorUser = await User.findById(req.user._id).select('firstName lastName').lean();

          const reportObj = {
            reportId: medicalRecord._id.toString(),
            patientName: patient.name,
            patientAge: patient.age,
            patientGender: patient.gender,
            patientIdText: patient.patientId || patient.patientId,
            doctorName: doctorUser ? `${doctorUser.firstName || ''} ${doctorUser.lastName || ''}`.trim() : undefined,
            labName: (medicalRecord.labName) || 'Unknown',
            sampleCollectedDate: medicalRecord.visitDate || undefined,
            reportDate: medicalRecord.updatedAt || medicalRecord.visitDate || new Date(),
            testType: 'Sugar (Diabetes)',
            fastingStatus: medicalRecord.fastingStatus || 'Unknown',
            tests,
            notes: medicalRecord.notes || undefined,
            documents: medicalRecord.documents || []
          };

          await Patient.findByIdAndUpdate(patientId, {
            $push: { labReports: reportObj }
          }).catch(err => console.warn('Failed to push structured lab report to patient:', err.message));
        }
      } catch (err) {
        console.warn('Error mapping labTests to structured labReports:', err.message);
      }
    }

    res.status(201).json({ 
      message: 'Medical record created successfully', 
      medicalRecord 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update medical record
// @route   PUT /api/doctor/medical-records/:id
// @access  Private/Doctor
const updateMedicalRecord = async (req, res) => {
  try {
    const medicalRecord = await MedicalRecord.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true }
    );

    if (!medicalRecord) {
      return res.status(404).json({ message: 'Medical record not found' });
    }

    res.json({ message: 'Medical record updated successfully', medicalRecord });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create prescription
// @route   POST /api/doctor/prescriptions
// @access  Private/Doctor
const createPrescription = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    // If appointmentId is provided, verify that the doctor is assigned to this appointment
    if (req.body.appointmentId) {
      const appointment = await Appointment.findById(req.body.appointmentId);
      
      if (!appointment) {
        return res.status(404).json({ message: 'Appointment not found' });
      }

        // Check if the doctor is the one assigned to this appointment
        if (!appointment.doctorId.equals(doctor._id)) {
          return res.status(403).json({ 
            message: 'You can only create prescriptions for your own appointments' 
          });
        }

        // NOTE: Removed strict status and time-based locking so doctors can create
        // prescriptions regardless of the current time/status of the appointment.
        // This avoids locking the prescription creation until appointment start.
    }

    // Map frontend 'medicines' -> schema 'medications'
    const medications = Array.isArray(req.body.medicines)
      ? req.body.medicines.map(m => ({
          medicineName: m.name,
          dosage: m.dosage,
          frequency: m.frequency || '',
          duration: m.duration,
          instructions: m.instructions || '',
          medicineType: m.medicineType || undefined
        }))
      : req.body.medications || [];

    const prescriptionData = {
      patientId: req.body.patientId,
      appointmentId: req.body.appointmentId,
      medications,
      diagnosis: req.body.diagnosis || req.body.diagnosis,
      notes: req.body.notes || req.body.additionalInstructions,
      additionalInstructions: req.body.additionalInstructions,
      followUpDays: req.body.followUpDays ? parseInt(req.body.followUpDays) : undefined,
      doctorId: doctor._id,
      doctorNameSnapshot: `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim(),
      doctorSignature: req.body.doctorSignature || doctor.signature || '',
      doctorStampImage: req.body.doctorStampImage || doctor.stampImage || '',
      // optional per-prescription seal image uploaded by doctor
      doctorSealImage: req.body.doctorSealImage || doctor.sealImage || '',
      // optional patient image included with this prescription
      patientImage: req.body.patientImage || '',
      doctorLicenseNumber: doctor.licenseNumber,
      hospital: doctor.hospital || 'Smart Healthcare System'
    };

    const prescription = await Prescription.create(prescriptionData);

    // Mark latest patient-submitted entry as reviewed when doctor issues prescription
    if (req.body.patientId) {
      const pendingRecord = await MedicalRecord.findOne({
        patientId: req.body.patientId,
        $or: [{ doctorId: { $exists: false } }, { doctorId: null }],
        diagnosis: { $in: ['Pending clinical review', 'Pending doctor review', 'Glucose monitoring entry'] }
      }).sort({ visitDate: -1 });

      if (pendingRecord) {
        pendingRecord.doctorId = doctor._id;
        pendingRecord.diagnosis = 'Reviewed';
        if (!pendingRecord.notes) {
          pendingRecord.notes = 'Reviewed after prescription issuance.';
        }
        await pendingRecord.save();
      }
    }

    // Link prescription to appointment and mark as reviewed on completion.
    if (req.body.appointmentId) {
      await Appointment.findByIdAndUpdate(
        req.body.appointmentId,
        {
          prescription: prescription._id,
          status: 'reviewed',
          reviewedAt: new Date(),
          appointmentEndTime: new Date()
        }
      );
    }

    // Link prescription to patient document for quick access
    if (prescription.patientId) {
      await Patient.findByIdAndUpdate(prescription.patientId, {
        $push: { prescriptions: prescription._id }
      }).catch(err => console.warn('Failed to push prescription to patient:', err.message));
    }

    res.status(201).json({ 
      message: 'Prescription created successfully', 
      prescription 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get prescriptions by appointment for doctor
// @route   GET /api/doctor/appointments/:appointmentId/prescriptions
// @access  Private/Doctor
const getAppointmentPrescriptions = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const appointment = await Appointment.findById(req.params.appointmentId)
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName' }
      });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    if (!appointment.doctorId.equals(doctor._id)) {
      return res.status(403).json({ message: 'Not authorized for this appointment' });
    }

    const prescriptions = await Prescription.find({
      appointmentId: appointment._id,
      doctorId: doctor._id
    }).sort({ createdAt: -1 });

    res.json({ appointment, prescriptions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create prescription by appointment context
// @route   POST /api/doctor/appointments/:appointmentId/prescriptions
// @access  Private/Doctor
const createAppointmentPrescription = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const appointment = await Appointment.findById(req.params.appointmentId);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });
    if (!appointment.doctorId.equals(doctor._id)) {
      return res.status(403).json({ message: 'Not authorized for this appointment' });
    }

    const medications = [{
      medicineName: req.body.medication,
      dosage: req.body.dosage,
      duration: req.body.duration,
      instructions: req.body.instructions || (req.body.quantity ? `Quantity: ${req.body.quantity}` : '')
    }];

    const prescription = await Prescription.create({
      patientId: appointment.patientId,
      appointmentId: appointment._id,
      doctorId: doctor._id,
      doctorNameSnapshot: `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim(),
      doctorSignature: doctor.signature || '',
      doctorStampImage: doctor.stampImage || '',
      // allow per-prescription seal uploaded by doctor in appointment-flow quick add
      doctorSealImage: req.body.doctorSealImage || doctor.sealImage || '',
      // optional patient image
      patientImage: req.body.patientImage || '',
      doctorLicenseNumber: doctor.licenseNumber,
      hospital: doctor.hospital || 'Smart Healthcare System',
      medications,
      notes: req.body.instructions || ''
    });

    const pendingRecord = await MedicalRecord.findOne({
      patientId: appointment.patientId,
      $or: [{ doctorId: { $exists: false } }, { doctorId: null }],
      diagnosis: { $in: ['Pending clinical review', 'Pending doctor review', 'Glucose monitoring entry'] }
    }).sort({ visitDate: -1 });

    if (pendingRecord) {
      pendingRecord.doctorId = doctor._id;
      pendingRecord.diagnosis = 'Reviewed';
      if (!pendingRecord.notes) {
        pendingRecord.notes = 'Reviewed after prescription issuance.';
      }
      await pendingRecord.save();
    }

    await Appointment.findByIdAndUpdate(appointment._id, {
      prescription: prescription._id,
      status: 'reviewed',
      reviewedAt: new Date(),
      appointmentEndTime: new Date()
    });

    res.status(201).json({ message: 'Prescription created successfully', prescription });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update prescription
// @route   PATCH /api/doctor/prescriptions/:prescriptionId
// @access  Private/Doctor
const updatePrescription = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const prescription = await Prescription.findOne({
      _id: req.params.prescriptionId,
      doctorId: doctor._id
    });

    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    if (req.body.medication || req.body.dosage || req.body.duration || req.body.instructions || req.body.quantity) {
      prescription.medications = [{
        medicineName: req.body.medication || prescription.medications?.[0]?.medicineName,
        dosage: req.body.dosage || prescription.medications?.[0]?.dosage,
        duration: req.body.duration || prescription.medications?.[0]?.duration,
        instructions: req.body.instructions || (req.body.quantity ? `Quantity: ${req.body.quantity}` : prescription.medications?.[0]?.instructions)
      }];
    }
    if (req.body.instructions) {
      prescription.notes = req.body.instructions;
    }

    await prescription.save();
    res.json({ message: 'Prescription updated successfully', prescription });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete prescription
// @route   DELETE /api/doctor/prescriptions/:prescriptionId
// @access  Private/Doctor
const deletePrescription = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const prescription = await Prescription.findOneAndDelete({
      _id: req.params.prescriptionId,
      doctorId: doctor._id
    });

    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    if (prescription.appointmentId) {
      await Appointment.findByIdAndUpdate(prescription.appointmentId, { $unset: { prescription: 1 } });
    }

    res.json({ message: 'Prescription deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Download prescription PDF
// @route   GET /api/doctor/prescriptions/:prescriptionId/download
// @access  Private/Doctor
const downloadPrescriptionPdf = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const prescription = await Prescription.findOne({
      _id: req.params.prescriptionId,
      doctorId: doctor._id
    })
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } });

    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    const pdfBuffer = await generatePrescriptionPdfBuffer(prescription, {
      doctorSignature: doctor.signature,
      doctorStampImage: doctor.stampImage,
      doctorSealImage: prescription.doctorSealImage || doctor.sealImage || null,
      patientImage: prescription.patientImage || null
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="prescription-${prescription.prescriptionId || prescription._id}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark prescription as sent to patient
// @route   POST /api/doctor/prescriptions/:prescriptionId/send
// @access  Private/Doctor
const sendPrescriptionToPatient = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const prescription = await Prescription.findOneAndUpdate(
      { _id: req.params.prescriptionId, doctorId: doctor._id },
      { sentAt: new Date() },
      { new: true }
    );

    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });
    res.json({ message: 'Prescription sent to patient', prescription });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all prescriptions created by doctor
// @route   GET /api/doctor/prescriptions
// @access  Private/Doctor
const getMyPrescriptions = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    const prescriptions = await Prescription.find({ doctorId: doctor._id })
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .populate({
        path: 'appointmentId'
      })
      .sort({ createdAt: -1 });

    // Ensure medicines virtual is exposed for frontend compatibility
    const result = prescriptions.map(p => {
      const obj = p.toObject();
      obj.medicines = obj.medicines || [];
      if (!obj.notes && obj.additionalInstructions) obj.notes = obj.additionalInstructions;
      return obj;
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update doctor schedule
// @route   PUT /api/doctor/schedule
// @access  Private/Doctor
const updateSchedule = async (req, res) => {
  try {
    const doctor = await Doctor.findOneAndUpdate(
      { userId: req.user._id },
      { schedule: req.body.schedule },
      { new: true }
    ).populate('userId', '-password');

    res.json({ message: 'Schedule updated successfully', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get doctor profile
// @route   GET /api/doctor/profile
// @access  Private/Doctor
const getProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id })
      .populate('userId', '-password');

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    res.json(doctor);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update doctor profile
// @route   PUT /api/doctor/profile
// @access  Private/Doctor
const updateProfile = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      phone,
      email,
      specialization,
      qualification,
      experience,
      licenseNumber,
      department,
      consultationFee,
      schedule,
      signature,
      stampImage
    } = req.body;

    // Update user info (only provided fields)
    const userUpdate = {};
    if (firstName !== undefined) userUpdate.firstName = firstName;
    if (lastName !== undefined) userUpdate.lastName = lastName;
    if (phone !== undefined) userUpdate.phone = phone;
    if (email !== undefined) userUpdate.email = email;

    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(req.user._id, userUpdate);
    }

    // Build doctor update payload
    const doctorUpdate = {};
    if (specialization !== undefined) doctorUpdate.specialization = specialization;
    if (qualification !== undefined) doctorUpdate.qualification = qualification;
    if (experience !== undefined) doctorUpdate.experience = experience;
    if (licenseNumber !== undefined) doctorUpdate.licenseNumber = licenseNumber;
    if (department !== undefined) doctorUpdate.department = department;
    if (consultationFee !== undefined) doctorUpdate.consultationFee = consultationFee;
    if (schedule !== undefined) doctorUpdate.schedule = schedule;
    if (signature !== undefined) doctorUpdate.signature = signature;
    if (stampImage !== undefined) doctorUpdate.stampImage = stampImage;

    const doctor = await Doctor.findOneAndUpdate(
      { userId: req.user._id },
      doctorUpdate,
      { new: true }
    ).populate('userId', '-password');

    res.json({ message: 'Profile updated successfully', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Check if doctor can access prescription page and get next available time
// @route   GET /api/doctor/prescription-access-status
// @access  Private/Doctor
const getPrescriptionAccessStatus = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor profile not found' });
    }

    // NOTE: Always allow doctors to access the prescription page.
    // Removed time-based locking so doctors can create and view prescriptions anytime.
    const passedAppointments = await Appointment.countDocuments({
      doctorId: doctor._id,
      appointmentDate: { $lt: new Date() },
      status: { $nin: ['cancelled'] }
    });

    res.json({
      canAccess: true,
      message: 'You can access the prescription page',
      accessibleAppointmentCount: passedAppointments,
      nextAccessTime: null
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get doctor's weekly schedule with appointments
// @route   GET /api/doctor/weekly-schedule
// @access  Private/Doctor
const getWeeklySchedule = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id }).populate('userId', 'firstName lastName');
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const getLocalDateString = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    // Rolling 7-day window starting today
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7);

    const weeklyAppointments = await Appointment.find({
      doctorId: doctor._id,
      appointmentDate: { $gte: startDate, $lt: endDate },
      status: { $nin: ['cancelled'] }
    })
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName phone' }
      })
      .sort({ appointmentDate: 1 });

    // Build schedule with day-wise appointments
    const weeklyData = {};

    for (let index = 0; index < 7; index += 1) {
      const dayDate = new Date(startDate);
      dayDate.setDate(dayDate.getDate() + index);
      const day = dayDate.toLocaleDateString('en-US', { weekday: 'long' });

      const scheduleForDay = doctor.schedule.find(s => s.day === day);
      const appointmentsForDay = weeklyAppointments.filter(apt => {
        const aptDate = new Date(apt.appointmentDate);
        return aptDate.toDateString() === dayDate.toDateString();
      });

      weeklyData[day] = {
        date: getLocalDateString(dayDate),
        displayDate: dayDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
        schedule: scheduleForDay || { day, startTime: '', endTime: '', isAvailable: false },
        appointments: appointmentsForDay,
        totalAppointments: appointmentsForDay.length,
        availableSlots: doctor.slotsPerDay - appointmentsForDay.length
      };
    }

    res.json({
      doctor: {
        _id: doctor._id,
        name: `${doctor.userId.firstName} ${doctor.userId.lastName}`,
        specialization: doctor.specialization,
        slotsPerDay: doctor.slotsPerDay
      },
      weekStartDate: getLocalDateString(startDate),
      weeklySchedule: weeklyData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get specific doctor's weekly schedule (for patient booking)
// @route   GET /api/patient/doctors/:id/weekly-schedule
// @access  Public/Patient
const getDoctorWeeklySchedule = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('userId', 'firstName lastName');
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const getLocalDateString = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    // Rolling 7-day window starting today
    const startDate = new Date();
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7);

    const weeklyAppointments = await Appointment.find({
      doctorId: doctor._id,
      appointmentDate: { $gte: startDate, $lt: endDate },
      status: { $nin: ['cancelled'] }
    })
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName' }
      });

    // Build schedule with day-wise appointments
    const weeklyData = {};

    for (let index = 0; index < 7; index += 1) {
      const dayDate = new Date(startDate);
      dayDate.setDate(dayDate.getDate() + index);
      const day = dayDate.toLocaleDateString('en-US', { weekday: 'long' });

      const scheduleForDay = doctor.schedule.find(s => s.day === day);
      const appointmentsForDay = weeklyAppointments.filter(apt => {
        const aptDate = new Date(apt.appointmentDate);
        return aptDate.toDateString() === dayDate.toDateString();
      });

      weeklyData[day] = {
        date: getLocalDateString(dayDate),
        displayDate: dayDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
        schedule: scheduleForDay || { day, startTime: '', endTime: '', isAvailable: false },
        appointmentCount: appointmentsForDay.length,
        availableSlots: doctor.slotsPerDay - appointmentsForDay.length
      };
    }

    res.json({
      doctor: {
        _id: doctor._id,
        name: `${doctor.userId.firstName} ${doctor.userId.lastName}`,
        specialization: doctor.specialization,
        consultationFee: doctor.consultationFee,
        slotsPerDay: doctor.slotsPerDay
      },
      weekStartDate: getLocalDateString(startDate),
      weeklySchedule: weeklyData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getPatients = async (req, res) => {
  try {
    // Return all patients with basic user info. In future this can be scoped to doctor's patients.
    const patients = await Patient.find()
      .populate('userId', '-password')
      .sort({ createdAt: -1 });

    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getDashboard,
  getMyAppointments,
  updateAppointmentStatus,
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
  getDoctorWeeklySchedule,
  getPatientInfo,
  getProfile,
  updateProfile,
  getPatients
};

// @desc    Get list of patients (for doctor view)
// @route   GET /api/doctor/patients
// @access  Private/Doctor
