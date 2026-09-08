const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const MedicalRecord = require('../models/MedicalRecord');
const Prescription = require('../models/Prescription');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Billing = require('../models/Billing');
const PDFDocument = require('pdfkit');
const { generatePrescriptionPdfBuffer } = require('../utils/prescriptionPdf');
const {
  createRazorpayOrder,
  verifyRazorpaySignature,
  getRazorpayKeyId
} = require('../services/razorpayService');
const { generateBillingPdfBuffer } = require('../utils/billingPdf');

const parseTimeToMinutes = (timeText) => {
  if (!timeText || typeof timeText !== 'string') return null;
  const text = timeText.trim();

  const ampmMatch = text.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]);
    const minute = Number(ampmMatch[2]);
    const ampm = ampmMatch[3].toUpperCase();
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 1 || hour > 12 || minute < 0 || minute > 59) {
      return null;
    }
    if (ampm === 'AM') {
      if (hour === 12) hour = 0;
    } else if (hour !== 12) {
      hour += 12;
    }
    return (hour * 60) + minute;
  }

  const hhmmMatch = text.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmmMatch) {
    const hour = Number(hhmmMatch[1]);
    const minute = Number(hhmmMatch[2]);
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return null;
    }
    return (hour * 60) + minute;
  }

  return null;
};

const parseLocalDate = (dateText) => {
  if (!dateText || typeof dateText !== 'string') return null;
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(dateText.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  date.setHours(0, 0, 0, 0);
  return date;
};

// ================= DASHBOARD & QUEUE =================
exports.getDashboard = async (req, res) => {
  try {
    // Check if user is a doctor
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (doctor) {
      // Doctor dashboard
      const todayStart = new Date().setHours(0, 0, 0, 0);
      const todayEnd = new Date().setHours(23, 59, 59, 999);

      const stats = {
        todayAppointments: await Appointment.countDocuments({ doctorId: doctor._id, appointmentDate: { $gte: todayStart, $lte: todayEnd }, status: { $ne: 'cancelled' } }),
        totalPatients: (await Appointment.distinct('patientId', { doctorId: doctor._id })).length,
        pendingReviews: await Appointment.countDocuments({ doctorId: doctor._id, status: 'pending' })
      };

      const upcoming = await Appointment.find({ doctorId: doctor._id, appointmentDate: { $gte: todayStart }, status: 'pending' })
        .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
        .sort({ appointmentDate: 1, timeSlot: 1 }).limit(5);

      return res.json({ stats, upcomingAppointments: upcoming });
    }

    // Patient dashboard
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Profile not found' });

    const todayStart = new Date().setHours(0, 0, 0, 0);

    const stats = {
      upcomingAppointments: await Appointment.countDocuments({ patientId: patient._id, appointmentDate: { $gte: todayStart }, status: 'pending' }),
      totalRecords: await MedicalRecord.countDocuments({ patientId: patient._id }),
      pendingPrescriptions: await Prescription.countDocuments({ patientId: patient._id, isActive: true, downloaded: false })
    };

    const upcoming = await Appointment.find({ patientId: patient._id, appointmentDate: { $gte: todayStart }, status: 'pending' })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ appointmentDate: 1, timeSlot: 1 }).limit(5);

    res.json({ stats, upcomingAppointments: upcoming });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= CLINICAL RECORDS =================
exports.createMedicalRecord = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) {
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    // Do not allow patients to submit records for other patients
    if (req.body.patientId && String(req.body.patientId) !== String(patient._id)) {
      return res.status(403).json({ message: 'Not authorized to create records for another patient' });
    }

    const parseNumber = (value) => {
      if (value === undefined || value === null || value === '') return undefined;
      const num = Number(value);
      return Number.isFinite(num) ? num : undefined;
    };

    const {
      chiefComplaint,
      diagnosis,
      symptoms,
      treatmentPlan,
      followUpDate,
      notes,
      remarks,
      testDate,
      fastingPlasmaGlucose,
      postprandialGlucose,
      randomBloodGlucose,
      hba1c,
      serumInsulin,
      ogttResult,
      age,
      gender,
      imageUrl
    } = req.body;

    const providedLabTests = Array.isArray(req.body.labTests) ? req.body.labTests : [];
    const generatedLabTests = [
      { testName: 'Fasting Plasma Glucose', result: parseNumber(fastingPlasmaGlucose), normalRange: '70-99 mg/dL' },
      { testName: 'Postprandial Glucose', result: parseNumber(postprandialGlucose), normalRange: '<140 mg/dL' },
      { testName: 'Random Blood Glucose', result: parseNumber(randomBloodGlucose), normalRange: '<140 mg/dL' },
      { testName: 'HbA1c', result: parseNumber(hba1c), normalRange: '<5.7 %' },
      { testName: 'Serum Insulin', result: parseNumber(serumInsulin), normalRange: '' },
      { testName: 'OGTT Result', result: parseNumber(ogttResult), normalRange: '' }
    ].filter(t => t.result !== undefined);

    const labTests = providedLabTests.length > 0 ? providedLabTests : generatedLabTests;
    const hasGlucoseData = generatedLabTests.length > 0;

    const normalizedSymptoms = Array.isArray(symptoms)
      ? symptoms.filter(Boolean)
      : (typeof symptoms === 'string' && symptoms.trim()
        ? symptoms.split(',').map(s => s.trim()).filter(Boolean)
        : []);

    const record = await MedicalRecord.create({
      patientId: patient._id,
      visitDate: testDate ? new Date(testDate) : new Date(),
      chiefComplaint: (chiefComplaint && String(chiefComplaint).trim())
        || (hasGlucoseData ? 'Self-submitted glucose monitoring update' : 'Patient health update'),
      diagnosis: (diagnosis && String(diagnosis).trim())
        || (hasGlucoseData ? 'Glucose monitoring entry' : 'Pending clinical review'),
      symptoms: normalizedSymptoms,
      treatmentPlan,
      followUpDate: followUpDate || undefined,
      notes: notes || remarks || undefined,
      imageUrl: imageUrl || undefined,
      glucoseMonitoring: hasGlucoseData ? {
        testDate: testDate ? new Date(testDate) : new Date(),
        fastingPlasmaGlucose: parseNumber(fastingPlasmaGlucose),
        postprandialGlucose: parseNumber(postprandialGlucose),
        randomBloodGlucose: parseNumber(randomBloodGlucose),
        hba1c: parseNumber(hba1c),
        serumInsulin: parseNumber(serumInsulin),
        ogttResult: parseNumber(ogttResult),
        age: parseNumber(age),
        gender: gender || undefined,
        remarks: remarks || undefined
      } : undefined,
      labTests
    });

    await Patient.findByIdAndUpdate(patient._id, { $push: { visits: record._id } });

    if (labTests.length > 0) {
      const tests = { fbs: {}, ppbs: {}, rbs: {}, hba1c: {} };
      labTests.forEach((t) => {
        const name = String(t.testName || '').toLowerCase();
        const value = parseNumber(t.result);
        if (value === undefined) return;

        if (name.includes('fast') || name.includes('fbs')) {
          tests.fbs = { result: value, unit: 'mg/dL', referenceRange: t.normalRange || '70-99' };
        } else if (name.includes('post') || name.includes('ppbs')) {
          tests.ppbs = { result: value, unit: 'mg/dL', referenceRange: t.normalRange || '<140' };
        } else if (name.includes('random') || name.includes('rbs')) {
          tests.rbs = { result: value, unit: 'mg/dL', referenceRange: t.normalRange || '<140' };
        } else if (name.includes('hba1c') || name.includes('a1c')) {
          tests.hba1c = { result: value, unit: '%', referenceRange: t.normalRange || '<5.7' };
        }
      });

      const hasSugar = Object.values(tests).some(obj => Object.keys(obj).length > 0);
      if (hasSugar) {
        const readingAge = parseNumber(age);
        const readingGender = gender || undefined;
        await Patient.findByIdAndUpdate(patient._id, {
          $push: {
            labReports: {
              reportId: record._id.toString(),
              patientName: patient.name,
              patientAge: readingAge ?? patient.age,
              patientGender: readingGender ?? patient.gender,
              patientIdText: patient.patientId,
              doctorName: 'Self-reported by patient',
              labName: 'Patient Submitted',
              sampleCollectedDate: record.visitDate,
              reportDate: new Date(),
              testType: 'Sugar (Diabetes)',
              fastingStatus: 'Unknown',
              tests,
              notes: remarks || notes || undefined
            }
          }
        });
      }
    }

    res.status(201).json({
      message: 'Medical record created successfully',
      medicalRecord: record
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= PRESCRIPTION MGMT =================
exports.createPrescription = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    const { patientId, appointmentId, medicines, diagnosis, notes } = req.body;

    // Handle frontend 'medicines' array mapping to backend 'medications'
    const medications = medicines.map(m => ({
      medicineName: m.name || m.medicineName,
      dosage: m.dosage,
      frequency: m.frequency,
      duration: m.duration,
      instructions: m.instructions
    }));

    const prescription = await Prescription.create({
      patientId,
      appointmentId,
      doctorId: doctor._id,
      medications,
      diagnosis,
      notes,
      doctorLicenseNumber: doctor.licenseNumber,
      hospital: doctor.hospital || 'Smart Healthcare'
    });

    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, {
        status: 'completed',
        prescription: prescription._id
      });
    }

    res.status(201).json({ message: 'Prescription issued successfully', prescription });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= SCHEDULE & PROFILE =================
exports.updateSchedule = async (req, res) => {
  try {
    const doctor = await Doctor.findOneAndUpdate(
      { userId: req.user._id },
      { schedule: req.body.schedule },
      { new: true }
    );
    res.json({ message: 'Schedule updated', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getPatientRecords = async (req, res) => {
  try {
    const records = await MedicalRecord.find({ patientId: req.params.patientId })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ visitDate: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id }).populate('userId', '-password');
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      phone,
      email,
      dateOfBirth,
      gender,
      address,
      bloodGroup,
      emergencyContactName,
      emergencyContactRelationship,
      emergencyContactPhone
    } = req.body;

    await User.findByIdAndUpdate(req.user._id, {
      firstName,
      lastName,
      phone,
      email,
      dateOfBirth,
      gender,
      address
    });

    const patient = await Patient.findOneAndUpdate(
      { userId: req.user._id },
      {
        bloodGroup,
        emergencyContact: {
          name: emergencyContactName,
          relationship: emergencyContactRelationship,
          phone: emergencyContactPhone
        }
      },
      { new: true }
    ).populate('userId', '-password');

    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });
    res.json({ message: 'Profile updated', patient });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= ADMIN FUNCTIONS =================

// Search patients by name, email, or phone
exports.searchPatients = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.status(400).json({ message: 'Search query is required' });

    const userMatches = await User.find({
      $or: [
        { firstName: new RegExp(query, 'i') },
        { lastName: new RegExp(query, 'i') },
        { email: new RegExp(query, 'i') },
        { phone: new RegExp(query, 'i') }
      ]
    }).select('_id');

    const userIds = userMatches.map((u) => u._id);

    const patients = await Patient.find({
      $or: [
        { userId: { $in: userIds } },
        { patientId: new RegExp(query, 'i') }
      ]
    }).populate('userId', 'firstName lastName email phone');

    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get patient timeline (appointments, records, prescriptions)
exports.getPatientTimeline = async (req, res) => {
  try {
    const { id } = req.params;
    const patient = await Patient.findById(id).populate('userId', 'firstName lastName email');
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    const appointments = await Appointment.find({ patientId: id })
      .populate('doctorId', 'specialization')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ appointmentDate: -1 });

    const records = await MedicalRecord.find({ patientId: id })
      .populate('doctorId', 'specialization')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ visitDate: -1 });

    const prescriptions = await Prescription.find({ patientId: id })
      .populate('doctorId', 'specialization')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ createdAt: -1 });

    const timeline = [
      ...appointments.map(a => ({ type: 'appointment', date: a.appointmentDate, data: a })),
      ...records.map(r => ({ type: 'record', date: r.visitDate, data: r })),
      ...prescriptions.map(p => ({ type: 'prescription', date: p.createdAt, data: p }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ patient, timeline });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get lab report preview for a medical record
exports.getLabReportPreview = async (req, res) => {
  try {
    const { recordId } = req.params;
    const record = await MedicalRecord.findById(recordId).populate('patientId', 'userId').populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } });
    if (!record) return res.status(404).json({ message: 'Medical record not found' });

    const labReports = record.labTests || [];
    res.json({ patient: record.patientId, labReports });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ================= PATIENT FUNCTIONS =================

// Get patient dashboard
exports.getDashboard = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const todayStart = new Date().setHours(0, 0, 0, 0);
    const todayEnd = new Date().setHours(23, 59, 59, 999);

    const stats = {
      upcomingAppointments: await Appointment.countDocuments({ patientId: patient._id, appointmentDate: { $gte: todayStart }, status: 'pending' }),
      totalRecords: await MedicalRecord.countDocuments({ patientId: patient._id }),
      pendingPrescriptions: await Prescription.countDocuments({ patientId: patient._id, isActive: true, downloaded: false })
    };

    const upcoming = await Appointment.find({ patientId: patient._id, appointmentDate: { $gte: todayStart }, status: 'pending' })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ appointmentDate: 1, timeSlot: 1 }).limit(5);

    res.json({ stats, upcomingAppointments: upcoming });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get all doctors
exports.getAllDoctors = async (req, res) => {
  try {
    const doctors = await Doctor.find({}).populate('userId', 'firstName lastName email').populate('department', 'name');
    res.json(doctors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Check doctor availability
exports.checkDoctorAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ message: 'date query parameter is required' });
    }

    const dayStart = parseLocalDate(date);
    if (!dayStart) {
      return res.status(400).json({ message: 'Invalid date format. Use YYYY-MM-DD' });
    }

    const doctor = await Doctor.findById(id);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const selectedDayName = weekDays[dayStart.getDay()];
    // Case insensitive matching
    const scheduleForDay = (doctor.schedule || []).find(
      (slot) => slot.day && slot.day.toLowerCase() === selectedDayName.toLowerCase()
    );
    const isDoctorAvailableThatDay = Boolean(scheduleForDay && scheduleForDay.isAvailable);

    const isSameLocalDay = (a, b) =>
      a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();

    const now = new Date();
    const endMinutes = parseTimeToMinutes(scheduleForDay?.endTime);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const bookingClosedForDay = Boolean(
      isDoctorAvailableThatDay
      && isSameLocalDay(dayStart, now)
      && endMinutes !== null
      && nowMinutes >= endMinutes
    );

    const maxSlots = Math.min(doctor.slotsPerDay || 10, 10);
    const appointments = await Appointment.find({
      doctorId: id,
      appointmentDate: { $gte: dayStart, $lt: dayEnd },
      status: { $nin: ['cancelled'] }
    }).select('slotIndex timeSlot');

    const bookedSlotIndexes = appointments
      .map((a) => a.slotIndex)
      .filter((slotIndex) => Number.isInteger(slotIndex));

    const bookedTimeSlots = appointments
      .map((a) => a.timeSlot?.startTime)
      .filter(Boolean);

    const remainingSlots = Math.max(0, maxSlots - appointments.length);

    res.json({
      date,
      available: isDoctorAvailableThatDay && !bookingClosedForDay && remainingSlots > 0,
      isDoctorAvailableThatDay,
      bookingClosedForDay,
      maxSlots,
      bookedCount: appointments.length,
      remainingSlots,
      bookedSlotIndexes,
      bookedTimeSlots
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Book appointment
exports.bookAppointment = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) {
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    const { doctorId, appointmentDate, timeSlot, reason, slotIndex } = req.body;
    if (!doctorId || !appointmentDate || !timeSlot?.startTime || !timeSlot?.endTime || !reason) {
      return res.status(400).json({ message: 'doctorId, appointmentDate, timeSlot, and reason are required' });
    }

    const dayStart = parseLocalDate(appointmentDate);
    if (!dayStart) {
      return res.status(400).json({ message: 'Invalid appointmentDate format. Use YYYY-MM-DD' });
    }

    // enforce daily slots limit (doctor.slotsPerDay)
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    if (dayStart < todayStart) {
      return res.status(400).json({ message: 'Appointment date cannot be in the past' });
    }

    const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const selectedDayName = weekDays[dayStart.getDay()];
    console.log('--- DEBUG SCHEDULE ---');
    console.log('Target Doctor ID:', doctor._id);
    console.log('Doctor Schedule Array:', JSON.stringify(doctor.schedule, null, 2));
    console.log('Selected Day:', selectedDayName);
    // Case insensitive matching
    const scheduleForDay = (doctor.schedule || []).find(
      (slot) => slot.day && slot.day.toLowerCase() === selectedDayName.toLowerCase()
    );
    if (!scheduleForDay || !scheduleForDay.isAvailable) {
      return res.status(400).json({ message: `Doctor is not available on ${selectedDayName} (Date parsed as: ${dayStart.toLocaleDateString()})` });
    }

    const isSameLocalDay = (a, b) =>
      a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();

    const now = new Date();
    const scheduleStartMinutes = parseTimeToMinutes(scheduleForDay.startTime);
    const scheduleEndMinutes = parseTimeToMinutes(scheduleForDay.endTime);
    const requestedStartMinutes = parseTimeToMinutes(timeSlot.startTime);
    const requestedEndMinutes = parseTimeToMinutes(timeSlot.endTime);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const bookingClosedForDay = Boolean(
      isSameLocalDay(dayStart, now)
      && scheduleEndMinutes !== null
      && nowMinutes >= scheduleEndMinutes
    );

    if (bookingClosedForDay) {
      return res.status(400).json({
        message: `Booking is closed for today because the doctor's schedule ended at ${scheduleForDay.endTime}`
      });
    }

    if (
      scheduleStartMinutes === null
      || scheduleEndMinutes === null
      || requestedStartMinutes === null
      || requestedEndMinutes === null
      || requestedEndMinutes <= requestedStartMinutes
    ) {
      return res.status(400).json({ message: 'Invalid doctor schedule or selected time slot' });
    }

    if (requestedStartMinutes < scheduleStartMinutes || requestedEndMinutes > scheduleEndMinutes) {
      return res.status(400).json({
        message: `Selected slot must be within doctor schedule (${scheduleForDay.startTime} - ${scheduleForDay.endTime})`
      });
    }

    const maxSlots = Math.min(doctor.slotsPerDay || 10, 10);

    const existingCount = await Appointment.countDocuments({
      doctorId,
      appointmentDate: { $gte: dayStart, $lt: dayEnd },
      status: { $nin: ['cancelled'] }
    });

    if (existingCount >= maxSlots) {
      return res.status(400).json({ message: 'Doctor is fully booked for this day' });
    }

    const slotConflictQuery = {
      doctorId,
      appointmentDate: { $gte: dayStart, $lt: dayEnd },
      status: { $nin: ['cancelled'] }
    };
    if (Number.isInteger(slotIndex)) {
      slotConflictQuery.slotIndex = slotIndex;
    } else {
      slotConflictQuery['timeSlot.startTime'] = timeSlot.startTime;
    }

    const existingSlotBooking = await Appointment.findOne(slotConflictQuery);
    if (existingSlotBooking) {
      return res.status(400).json({ message: 'Selected time slot is already booked' });
    }

    // Use the local dayStart parsed previously to store Date object securely
    const appointmentDBDate = new Date(dayStart);

    const appointment = await Appointment.create({
      patientId: patient._id,
      doctorId,
      appointmentDate: appointmentDBDate,
      timeSlot,
      slotIndex: Number.isInteger(slotIndex) ? slotIndex : undefined,
      reason,
      status: 'pending'
    });

    res.status(201).json({ message: 'Appointment booked', appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get my appointments
exports.getMyAppointments = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    const appointments = await Appointment.find({ patientId: patient._id })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ appointmentDate: -1 });
    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Cancel appointment
exports.cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const patient = await Patient.findOne({ userId: req.user._id });
    const appointment = await Appointment.findOneAndUpdate(
      { _id: id, patientId: patient._id, status: 'pending' },
      { status: 'cancelled' },
      { new: true }
    );
    if (!appointment) return res.status(404).json({ message: 'Appointment not found or cannot be cancelled' });
    res.json({ message: 'Appointment cancelled', appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get my medical records
exports.getMyMedicalRecords = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });

    // Get MedicalRecord documents
    const medicalRecords = await MedicalRecord.find({ patientId: patient._id })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ visitDate: -1 });

    // Check if patient has any prescriptions from doctors (to determine if health data should be marked completed)
    const hasDoctorPrescription = await Prescription.exists({
      patientId: patient._id
    });

    // Include patient self-submitted health-data entries in patient history view
    const healthDataEntries = Array.isArray(patient.healthData)
      ? patient.healthData.map((entry) => ({
        _id: entry._id,
        patientId: patient._id,
        doctorId: entry.reviewedBy || null,
        visitDate: entry.testDate || entry.date,
        createdAt: entry.date || entry.testDate || new Date(),
        chiefComplaint: 'Patient-submitted glucose monitoring update',
        status: entry.reviewedBy ? 'completed' : 'pending',
        diagnosis: entry.reviewedBy ? 'Completed' : (entry.status || 'Pending Review'),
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

    // Include legacy medical-history conditions saved directly on patient profile.
    const legacyMedicalHistoryEntries = Array.isArray(patient.medicalHistory)
      ? patient.medicalHistory.map((entry) => ({
        _id: entry._id,
        patientId: patient._id,
        doctorId: null,
        visitDate: entry.diagnosedDate,
        createdAt: entry.diagnosedDate || patient.createdAt || new Date(),
        chiefComplaint: 'Legacy patient medical history',
        diagnosis: entry.condition || 'Medical history entry',
        symptoms: [],
        vitalSigns: {},
        treatmentPlan: entry.status ? `Condition status: ${entry.status}` : '',
        notes: entry.status ? `Legacy record status: ${entry.status}` : '',
        sourceType: 'patient_legacy_history'
      }))
      : [];

    // Merge all record types and sort by date
    const allRecords = [...medicalRecords, ...healthDataEntries, ...legacyMedicalHistoryEntries]
      .sort((a, b) => new Date(b.visitDate || b.createdAt || 0) - new Date(a.visitDate || a.createdAt || 0));

    res.json({ medicalRecords: allRecords });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get my prescriptions
exports.getMyPrescriptions = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    const prescriptions = await Prescription.find({ patientId: patient._id })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({
        path: 'appointmentId',
        select: 'appointmentId appointmentDate appointmentDay timeSlot reason status type symptoms'
      })
      .sort({ createdAt: -1 });
    res.json(prescriptions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get my bills
exports.getMyBills = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    const bills = await Billing.find({ patientId: patient._id })
      .populate({
        path: 'appointmentId',
        populate: {
          path: 'doctorId',
          populate: { path: 'userId', select: 'firstName lastName' }
        }
      })
      .sort({ createdAt: -1 });

    const normalizedBills = bills.map((bill) => {
      const plain = bill.toObject();
      return {
        ...plain,
        amount: plain.totalAmount
      };
    });

    res.json(normalizedBills);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getDueAmount = (bill) => {
  const total = Number(bill.totalAmount || 0);
  const paid = Number(bill.paidAmount || 0);
  const remaining = bill.remainingAmount !== undefined && bill.remainingAmount !== null
    ? Number(bill.remainingAmount)
    : total - paid;

  if (!Number.isFinite(remaining)) {
    return Math.max(0, total - paid);
  }
  return Math.max(0, remaining);
};

exports.getRazorpayPublicKey = async (req, res) => {
  try {
    const keyId = getRazorpayKeyId();
    if (!keyId) {
      return res.status(500).json({ message: 'Razorpay key is not configured' });
    }
    return res.json({ keyId });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.createBillRazorpayOrder = async (req, res) => {
  try {
    const { billId } = req.params;
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const bill = await Billing.findOne({ _id: billId, patientId: patient._id });
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    if (bill.paymentStatus === 'paid' || bill.paymentStatus === 'cancelled') {
      return res.status(400).json({ message: 'Bill is not payable' });
    }

    const amountDue = getDueAmount(bill);
    if (amountDue <= 0) {
      return res.status(400).json({ message: 'No due amount for this bill' });
    }

    const order = await createRazorpayOrder({
      amountInRupees: amountDue,
      receipt: `${bill.billId || bill._id}-${Date.now()}`,
      notes: {
        billId: String(bill._id),
        patientId: String(patient._id)
      }
    });

    bill.razorpayOrderId = order.id;
    bill.razorpayOrderAmount = order.amount;
    await bill.save();

    return res.json({
      keyId: getRazorpayKeyId(),
      order,
      bill: {
        _id: bill._id,
        billId: bill.billId,
        amountDue,
        totalAmount: bill.totalAmount,
        paidAmount: bill.paidAmount
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

exports.verifyBillRazorpayPayment = async (req, res) => {
  try {
    const { billId } = req.params;
    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature
    } = req.body;

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ message: 'Missing Razorpay payment details' });
    }

    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const bill = await Billing.findOne({ _id: billId, patientId: patient._id });
    if (!bill) return res.status(404).json({ message: 'Bill not found' });

    if (bill.razorpayOrderId !== orderId) {
      return res.status(400).json({ message: 'Invalid Razorpay order for this bill' });
    }

    const validSignature = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature
    });
    if (!validSignature) {
      return res.status(400).json({ message: 'Razorpay signature verification failed' });
    }

    const totalAmount = Number(bill.totalAmount || 0);
    const currentPaid = Number(bill.paidAmount || 0);
    const paidNow = Math.max(0, Number(bill.razorpayOrderAmount || 0) / 100);
    const updatedPaid = Math.min(totalAmount, currentPaid + paidNow);
    const remaining = Math.max(0, totalAmount - updatedPaid);

    bill.paidAmount = updatedPaid;
    bill.remainingAmount = remaining;
    bill.paymentStatus = remaining === 0 ? 'paid' : 'partial';
    bill.paymentMethod = 'online';
    bill.paymentDate = new Date();
    bill.razorpayPaymentId = paymentId;
    bill.razorpaySignature = signature;
    bill.razorpayVerifiedAt = new Date();
    await bill.save();

    return res.json({
      message: 'Payment verified successfully',
      bill
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// Add health data
exports.addHealthData = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const numericRanges = {
      fastingPlasmaGlucose: { min: 20, max: 600, label: 'Fasting Plasma Glucose' },
      postprandialGlucose: { min: 20, max: 700, label: 'Postprandial Glucose' },
      randomBloodGlucose: { min: 20, max: 700, label: 'Random Blood Glucose' },
      hba1c: { min: 2, max: 20, label: 'HbA1c' },
      serumInsulin: { min: 0.1, max: 500, label: 'Serum Insulin' },
      ogttResult: { min: 20, max: 700, label: 'OGTT Result' },
      age: { min: 0, max: 150, label: 'Age' }
    };

    const parseOptionalNumber = (value) => {
      if (value === undefined || value === null || value === '') return undefined;
      const numeric = Number(value);
      return Number.isFinite(numeric) ? numeric : undefined;
    };

    const validateNumericField = (field, rawValue) => {
      if (rawValue === undefined || rawValue === null || rawValue === '') return null;
      const numeric = parseOptionalNumber(rawValue);
      if (numeric === undefined) {
        return `${numericRanges[field]?.label || field} must be a valid number`;
      }
      const range = numericRanges[field];
      if (range && (numeric < range.min || numeric > range.max)) {
        return `${range.label} must be between ${range.min} and ${range.max}`;
      }
      return null;
    };

    const validationErrors = [];
    Object.keys(numericRanges).forEach((field) => {
      const error = validateNumericField(field, req.body[field]);
      if (error) validationErrors.push(error);
    });

    if (validationErrors.length) {
      return res.status(400).json({ message: validationErrors.join('; ') });
    }

    const healthData = {
      date: new Date(),
      testDate: req.body.testDate ? new Date(req.body.testDate) : undefined,
      fastingPlasmaGlucose: parseOptionalNumber(req.body.fastingPlasmaGlucose),
      postprandialGlucose: parseOptionalNumber(req.body.postprandialGlucose),
      randomBloodGlucose: parseOptionalNumber(req.body.randomBloodGlucose),
      hba1c: parseOptionalNumber(req.body.hba1c),
      serumInsulin: parseOptionalNumber(req.body.serumInsulin),
      ogttResult: parseOptionalNumber(req.body.ogttResult),
      age: parseOptionalNumber(req.body.age),
      gender: req.body.gender || undefined,
      remarks: req.body.remarks || undefined,
      imageUrl: req.body.imageUrl || undefined
    };

    await Patient.findByIdAndUpdate(patient._id, { $push: { healthData } });
    res.json({ message: 'Health data added', healthData });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get health data
exports.getHealthData = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const numericRanges = {
      fastingPlasmaGlucose: { min: 20, max: 600 },
      postprandialGlucose: { min: 20, max: 700 },
      randomBloodGlucose: { min: 20, max: 700 },
      hba1c: { min: 2, max: 20 },
      serumInsulin: { min: 0.1, max: 500 },
      ogttResult: { min: 20, max: 700 },
      age: { min: 0, max: 150 }
    };

    const sanitizeField = (field, value) => {
      if (value === undefined || value === null) return undefined;
      const range = numericRanges[field];
      if (!range || !Number.isFinite(value)) return undefined;
      return value >= range.min && value <= range.max ? value : undefined;
    };

    const normalized = (patient.healthData || []).map((entry) => ({
      _id: entry._id,
      visitDate: entry.testDate || entry.date,
      doctorId: entry.reviewedBy || null,
      imageUrl: entry.imageUrl || undefined,
      glucoseMonitoring: {
        fastingPlasmaGlucose: sanitizeField('fastingPlasmaGlucose', entry.fastingPlasmaGlucose),
        postprandialGlucose: sanitizeField('postprandialGlucose', entry.postprandialGlucose),
        randomBloodGlucose: sanitizeField('randomBloodGlucose', entry.randomBloodGlucose),
        hba1c: sanitizeField('hba1c', entry.hba1c),
        serumInsulin: sanitizeField('serumInsulin', entry.serumInsulin),
        ogttResult: sanitizeField('ogttResult', entry.ogttResult),
        age: sanitizeField('age', entry.age),
        gender: entry.gender,
        remarks: entry.remarks
      }
    }));
    res.json({ healthData: normalized });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Mark prescription as downloaded
exports.markPrescriptionDownloaded = async (req, res) => {
  try {
    const { prescriptionId } = req.params;
    const patient = await Patient.findOne({ userId: req.user._id });
    await Prescription.findOneAndUpdate({ _id: prescriptionId, patientId: patient._id }, { downloaded: true });
    res.json({ message: 'Prescription marked as downloaded' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Download prescription
exports.downloadPrescription = async (req, res) => {
  try {
    const { prescriptionId } = req.params;
    const patient = await Patient.findOne({ userId: req.user._id });
    const prescription = await Prescription.findOne({ _id: prescriptionId, patientId: patient._id })
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } });
    if (!prescription) return res.status(404).json({ message: 'Prescription not found' });

    const doctor = prescription.doctorId?._id
      ? await Doctor.findById(prescription.doctorId._id).select('signature stampImage')
      : null;

    const pdfBuffer = await generatePrescriptionPdfBuffer(prescription, {
      doctorSignature: doctor?.signature,
      doctorStampImage: doctor?.stampImage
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

// Export prescriptions as PDF
exports.exportPrescriptionsPDF = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });
    const { date } = req.query;

    const query = { patientId: patient._id };
    if (date) {
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      query.createdAt = { $gte: dayStart, $lte: dayEnd };
    }

    const prescriptions = await Prescription.find(query)
      .populate({ path: 'patientId', populate: { path: 'userId', select: 'firstName lastName' } })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'firstName lastName' } })
      .sort({ createdAt: -1 });

    if (!prescriptions.length) {
      return res.status(404).json({ message: 'No prescriptions found for export' });
    }

    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => {
      const fileBuffer = Buffer.concat(chunks);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="prescriptions-export-${date || 'all'}.pdf"`);
      res.send(fileBuffer);
    });

    doc.fontSize(18).text('Patient Prescription Export', { align: 'center' });
    doc.moveDown(0.4);
    doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown();

    prescriptions.forEach((prescription, index) => {
      if (index > 0) doc.addPage();

      const doctorName = `${prescription.doctorId?.userId?.firstName || ''} ${prescription.doctorId?.userId?.lastName || ''}`.trim() || 'N/A';
      const rxId = prescription.prescriptionId || prescription._id;

      doc.fontSize(14).text(`Prescription ${index + 1}`);
      doc.moveDown(0.3);
      doc.fontSize(11).text(`Prescription ID: ${rxId}`);
      doc.text(`Doctor: Dr. ${doctorName}`);
      doc.text(`License: ${prescription.doctorLicenseNumber || 'N/A'}`);
      doc.text(`Date: ${new Date(prescription.createdAt).toLocaleString()}`);
      doc.moveDown(0.5);
      doc.text(`Diagnosis: ${prescription.diagnosis || 'N/A'}`);
      doc.text(`Notes: ${prescription.notes || prescription.additionalInstructions || 'N/A'}`);
      doc.moveDown(0.5);
      doc.fontSize(12).text('Medications', { underline: true });
      doc.moveDown(0.3);

      (prescription.medications || []).forEach((med, medIdx) => {
        doc.fontSize(10).text(
          `${medIdx + 1}. ${med.medicineName || 'N/A'} | Dosage: ${med.dosage || 'N/A'} | Frequency: ${med.frequency || 'N/A'} | Duration: ${med.duration || 'N/A'}`
        );
        if (med.instructions) {
          doc.text(`   Instructions: ${med.instructions}`);
        }
        doc.moveDown(0.2);
      });
    });

    doc.end();
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Upload lab report (Patient)
// @route   POST /api/patient/lab-reports/upload
// @access  Private/Patient
exports.uploadLabReport = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const { fileName, fileUrl, fileType, testType, date } = req.body;

    if (!fileUrl) {
      return res.status(400).json({ message: 'File URL is required' });
    }

    const reportObj = {
      reportId: `SELF-${Date.now()}`,
      patientName: `${req.user.firstName} ${req.user.lastName}`,
      patientIdText: patient.patientId,
      doctorName: 'Self-Uploaded',
      labName: 'Patient Upload',
      reportDate: date ? new Date(date) : new Date(),
      testType: testType || 'General Report',
      documents: [{
        fileName: fileName || 'Uploaded Report',
        fileUrl,
        fileType: fileType || 'application/pdf',
        uploadDate: new Date()
      }]
    };

    await Patient.findByIdAndUpdate(patient._id, {
      $push: { labReports: reportObj }
    });

    res.status(201).json({ message: 'Report uploaded successfully', report: reportObj });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete prescription (Patient)
// @route   DELETE /api/patient/prescriptions/:prescriptionId
// @access  Private/Patient
exports.deletePrescription = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    const prescription = await Prescription.findOneAndDelete({
      _id: req.params.prescriptionId,
      patientId: patient._id
    });

    if (!prescription) {
      return res.status(404).json({ message: 'Prescription not found' });
    }

    // Also remove from patient's prescriptions array
    await Patient.findByIdAndUpdate(patient._id, {
      $pull: { prescriptions: req.params.prescriptionId }
    });

    res.json({ message: 'Prescription deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Download bill invoice (Patient)
// @route   GET /api/patient/bills/:billId/invoice
// @access  Private/Patient
exports.downloadBillInvoice = async (req, res) => {
  try {
    const { billId } = req.params;
    const { status: forcedStatus } = req.query;

    console.log('Download invoice request:', { billId, forcedStatus, userId: req.user._id });

    const patient = await Patient.findOne({ userId: req.user._id }).populate('userId', 'firstName lastName phone');
    if (!patient) {
      console.log('Patient not found for user:', req.user._id);
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    const bill = await Billing.findOne({ _id: billId, patientId: patient._id });
    if (!bill) {
      console.log('Bill not found:', { billId, patientId: patient._id });
      return res.status(404).json({ message: 'Bill not found' });
    }

    console.log('Generating PDF for bill:', bill._id);
    const pdfBuffer = await generateBillingPdfBuffer(bill, patient, forcedStatus);

    const filename = `invoice-${bill.billId || bill._id}${forcedStatus ? '-' + forcedStatus : ''}.pdf`;
    console.log('PDF generated successfully, filename:', filename);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Invoice download error:', error);
    res.status(500).json({ message: error.message });
  }
};
