const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');
const Appointment = require('../models/Appointment');
const Billing = require('../models/Billing');
const MedicalRecord = require('../models/MedicalRecord');
const Prescription = require('../models/Prescription');
const { sendEmail } = require('../services/emailService');

// ============= DASHBOARD =============

// @desc    Get admin dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private/Admin
const getDashboardStats = async (req, res) => {
  try {
    const totalPatients = await Patient.countDocuments();
    const totalDoctors = await Doctor.countDocuments();
    const totalAppointments = await Appointment.countDocuments();
    const todayAppointments = await Appointment.countDocuments({
      appointmentDate: {
        $gte: new Date(new Date().setHours(0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59))
      }
    });

    const pendingBills = await Billing.countDocuments({ paymentStatus: 'pending' });
    const totalRevenue = await Billing.aggregate([
      { $match: { paymentStatus: { $in: ['paid', 'partial'] } } },
      { $group: { _id: null, total: { $sum: '$paidAmount' } } }
    ]);

    const recentAppointments = await Appointment.find()
      .populate('patientId', 'patientId')
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      stats: {
        totalPatients,
        totalDoctors,
        totalAppointments,
        todayAppointments,
        pendingBills,
        totalRevenue: totalRevenue[0]?.total || 0
      },
      recentAppointments
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= USER MANAGEMENT =============

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
const getAllUsers = async (req, res) => {
  try {
    const { role, status, search } = req.query;
    let query = {};

    if (role) query.role = role;
    if (status) query.isActive = status === 'active';
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query).select('-password').sort({ createdAt: -1 });

    // Populate doctor/patient data for each user
    const usersWithDetails = await Promise.all(users.map(async (user) => {
      const userObj = user.toObject();
      if (user.role === 'doctor') {
        const doctor = await Doctor.findOne({ userId: user._id });
        if (doctor) {
          userObj.doctorDetails = doctor;
        }
      } else if (user.role === 'patient') {
        const patient = await Patient.findOne({ userId: user._id });
        if (patient) {
          userObj.patientDetails = patient;
        }
      }
      return userObj;
    }));

    res.json(usersWithDetails);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new user (Admin can create doctors/patients)
// @route   POST /api/admin/users
// @access  Private/Admin
const createUser = async (req, res) => {
  try {
    let { email, password, role, firstName, lastName, phone, dateOfBirth, gender, address } = req.body;

    // Normalize email
    email = email.trim().toLowerCase();

    // Generate username from email (first part before @)
    const username = email.split('@')[0].toLowerCase();

    // Check for existing user with normalized email
    const userExists = await User.findOne({ email: email });
    if (userExists) {
      return res.status(400).json({ message: `User with email ${email} already exists` });
    }

    const usernameExists = await User.findOne({ username });
    const buildPatientData = (userId) => ({
      userId,
      bloodGroup: req.body.bloodGroup || undefined,
      height: req.body.height !== undefined && req.body.height !== null && req.body.height !== '' ? Number(req.body.height) : undefined,
      weight: req.body.weight !== undefined && req.body.weight !== null && req.body.weight !== '' ? Number(req.body.weight) : undefined,
      emergencyContact: req.body.emergencyContact && req.body.emergencyContact.name ? {
        name: req.body.emergencyContact.name,
        relationship: req.body.emergencyContact.relationship || undefined,
        phone: req.body.emergencyContact.phone || undefined
      } : undefined,
      allergies: Array.isArray(req.body.allergies) ? req.body.allergies : [],
      currentMedications: Array.isArray(req.body.currentMedications) ? req.body.currentMedications : [],
      insuranceInfo: req.body.insuranceInfo && req.body.insuranceInfo.provider ? {
        provider: req.body.insuranceInfo.provider,
        policyNumber: req.body.insuranceInfo.policyNumber || undefined,
        validUntil: req.body.insuranceInfo.validUntil || undefined
      } : undefined
    });

    if (usernameExists) {
      // If username exists, append a random number
      const newUsername = `${username}${Math.floor(Math.random() * 10000)}`;
      
      const userData = {
        username: newUsername,
        email,
        password,
        role,
        firstName,
        lastName,
        phone,
        dateOfBirth,
        address
      };

      // Only add gender if it's not empty
      if (gender && gender.trim()) {
        userData.gender = gender.trim();
      }
      
      const user = await User.create(userData);

      // Create role-specific profile
      if (role === 'patient') {
        console.log('Creating patient with userId:', user._id);
        const patientData = buildPatientData(user._id);
        console.log('Patient data:', patientData);
        const patient = await Patient.create(patientData);
        console.log('Patient created successfully:', patient.patientId);
      } else if (role === 'doctor') {
        await Doctor.create({
          userId: user._id,
          specialization: req.body.specialization,
          qualification: req.body.qualification,
          experience: req.body.experience,
          licenseNumber: req.body.licenseNumber,
          department: req.body.department,
          consultationFee: req.body.consultationFee,
          schedule: req.body.schedule || []
        });
      }

      return res.status(201).json({
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        message: 'User created successfully'
      });
    }

    const userData = {
      username,
      email,
      password,
      role,
      firstName,
      lastName,
      phone,
      dateOfBirth,
      address
    };

    // Only add gender if it's not empty
    if (gender && gender.trim()) {
      userData.gender = gender.trim();
    }

    const user = await User.create(userData);

    if (role === 'patient') {
      console.log('Creating patient with userId:', user._id);
      const patientData = buildPatientData(user._id);
      console.log('Patient data:', patientData);
      
      // Retry logic for duplicate patientId
      let patient;
      let retries = 0;
      const maxRetries = 3;
      
      while (retries < maxRetries) {
        try {
          patient = await Patient.create(patientData);
          console.log('Patient created successfully:', patient.patientId);
          break;
        } catch (error) {
          if (error.code === 11000 && error.keyPattern?.patientId) {
            retries++;
            console.log(`Duplicate patientId detected, retrying... (${retries}/${maxRetries})`);
            if (retries >= maxRetries) {
              throw new Error('Failed to generate unique patientId after multiple attempts');
            }
            // Wait a moment and retry
            await new Promise(resolve => setTimeout(resolve, 100));
          } else {
            throw error;
          }
        }
      }
    } else if (role === 'doctor') {
      await Doctor.create({
        userId: user._id,
        specialization: req.body.specialization,
        qualification: req.body.qualification,
        experience: req.body.experience,
        licenseNumber: req.body.licenseNumber,
        department: req.body.department,
        consultationFee: req.body.consultationFee,
        schedule: req.body.schedule || []
      });
    }

    res.status(201).json({ 
      message: 'User created successfully', 
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('Error creating user:', error);
    let errorMessage = error.message;
    
    if (error.message.includes('patientId')) {
      errorMessage = 'Failed to generate patient ID. Please try again.';
    } else if (error.message.includes('duplicate key') || error.code === 11000) {
      errorMessage = 'A user with this email already exists.';
    } else if (error.message.includes('validation failed') && error.errors) {
      const details = Object.values(error.errors).map((e) => e.message).join('; ');
      errorMessage = `Validation error: ${details}`;
    } else if (error.message.includes('validation failed')) {
      errorMessage = 'Validation error: Please check all required fields.';
    }
    
    res.status(500).json({ message: errorMessage });
  }
};

// @desc    Update user
// @route   PUT /api/admin/users/:id
// @access  Private/Admin
const updateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update user basic info
    const { role, specialization, qualification, experience, licenseNumber, department, consultationFee, bloodGroup, emergencyContact, allergies, medicalHistory, ...userData } = req.body;

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { $set: userData },
      { new: true, runValidators: true }
    ).select('-password');

    // Update role-specific data
    if (user.role === 'doctor') {
      await Doctor.findOneAndUpdate(
        { userId: user._id },
        {
          specialization,
          qualification,
          experience,
          licenseNumber,
          department,
          consultationFee
        },
        { new: true, runValidators: true }
      );
    } else if (user.role === 'patient') {
      await Patient.findOneAndUpdate(
        { userId: user._id },
        {
          bloodGroup,
          emergencyContact: emergencyContact ? {
            name: emergencyContact,
            phone: userData.phone
          } : undefined,
          allergies: allergies ? allergies.split(',').map(a => a.trim()) : [],
          medicalHistory
        },
        { new: true, runValidators: true }
      );
    }

    res.json({ message: 'User updated successfully', user: updatedUser });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete user
// @route   DELETE /api/admin/users/:id
// @access  Private/Admin
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Delete associated profiles
    if (user.role === 'doctor') {
      await Doctor.findOneAndDelete({ userId: user._id });
    } else if (user.role === 'patient') {
      await Patient.findOneAndDelete({ userId: user._id });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle user active status
// @route   PATCH /api/admin/users/:id/toggle-status
// @access  Private/Admin
const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.json({ 
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      isActive: user.isActive 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= ADMIN MANAGEMENT =============

// @desc    Get all admins
// @route   GET /api/admin/admins
// @access  Private/Admin
const getAllAdmins = async (req, res) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('-password').sort({ createdAt: -1 });
    res.json(admins);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create new admin
// @route   POST /api/admin/admins
// @access  Private/Admin
const createAdmin = async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body;

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'Admin already exists' });
    }

    const admin = await User.create({
      email,
      password,
      role: 'admin',
      firstName,
      lastName,
      phone,
      isActive: true
    });

    res.status(201).json({
      _id: admin._id,
      email: admin.email,
      role: admin.role,
      firstName: admin.firstName,
      lastName: admin.lastName,
      phone: admin.phone,
      isActive: admin.isActive
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update admin
// @route   PUT /api/admin/admins/:id
// @access  Private/Admin
const updateAdmin = async (req, res) => {
  try {
    const admin = await User.findById(req.params.id);

    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ message: 'Admin not found' });
    }

    const { firstName, lastName, phone, isActive } = req.body;

    admin.firstName = firstName || admin.firstName;
    admin.lastName = lastName || admin.lastName;
    admin.phone = phone || admin.phone;
    if (isActive !== undefined) admin.isActive = isActive;

    await admin.save();

    res.json({
      _id: admin._id,
      email: admin.email,
      role: admin.role,
      firstName: admin.firstName,
      lastName: admin.lastName,
      phone: admin.phone,
      isActive: admin.isActive
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete admin
// @route   DELETE /api/admin/admins/:id
// @access  Private/Admin
const deleteAdmin = async (req, res) => {
  try {
    const admin = await User.findById(req.params.id);

    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ message: 'Admin not found' });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: 'Admin deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= DOCTOR MANAGEMENT =============

// @desc    Get all doctors
// @route   GET /api/admin/doctors
// @access  Private/Admin
const getAllDoctors = async (req, res) => {
  try {
    const { department, specialization, search } = req.query;
    let query = {};

    if (department) query.department = department;
    if (specialization) query.specialization = specialization;

    const doctors = await Doctor.find(query)
      .populate('userId', '-password')
      .sort({ createdAt: -1 });

    // Filter by search if provided (search in doctor name or specialization)
    let filteredDoctors = doctors;
    if (search) {
      filteredDoctors = doctors.filter(doctor => 
        doctor.userId.firstName.toLowerCase().includes(search.toLowerCase()) ||
        doctor.userId.lastName.toLowerCase().includes(search.toLowerCase()) ||
        doctor.specialization.toLowerCase().includes(search.toLowerCase())
      );
    }

    res.json(filteredDoctors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get doctor by ID
// @route   GET /api/admin/doctors/:id
// @access  Private/Admin
const getDoctorById = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate('userId', '-password');

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const appointments = await Appointment.countDocuments({ doctorId: doctor._id });
    const patients = await Appointment.distinct('patientId', { doctorId: doctor._id });

    res.json({
      doctor,
      stats: {
        totalAppointments: appointments,
        totalPatients: patients.length
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update doctor profile
// @route   PUT /api/admin/doctors/:id
// @access  Private/Admin
const updateDoctor = async (req, res) => {
  try {
    const { schedule, ...otherData } = req.body;
    
    // Handle schedule updates - ensure only unique days with valid times
    let updateData = { ...otherData };
    
    if (schedule && Array.isArray(schedule)) {
      // Validate schedule data
      const validSchedule = schedule.filter(slot => {
        if (!slot.day || !slot.startTime || !slot.endTime) return false;
        return true;
      });
      updateData.schedule = validSchedule;
    }

    const doctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    ).populate('userId', '-password');

    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    res.json({ message: 'Doctor updated successfully', doctor });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= PATIENT MANAGEMENT =============

// @desc    Get all patients
// @route   GET /api/admin/patients
// @access  Private/Admin
const getAllPatients = async (req, res) => {
  try {
    const { bloodGroup, patientId, search } = req.query;
    console.log('getAllPatients called with query:', { bloodGroup, patientId, search });
    
    let matchQuery = {};

    if (bloodGroup) matchQuery.bloodGroup = bloodGroup;

    const patients = await Patient.find(matchQuery)
      .populate('userId', '-password')
      .sort({ createdAt: -1 });

    console.log(`Found ${patients.length} patients from database`);

    // Filter by patientId, search, or both if provided
    let filteredPatients = patients;
    if (patientId || search) {
      filteredPatients = patients.filter(patient => {
        const matchesPatientId = !patientId || patient.patientId.toLowerCase().includes(patientId.toLowerCase());
        const matchesSearch = !search || 
          patient.userId.firstName.toLowerCase().includes(search.toLowerCase()) ||
          patient.userId.lastName.toLowerCase().includes(search.toLowerCase());
        return matchesPatientId && matchesSearch;
      });
      console.log(`After filtering: ${filteredPatients.length} patients`);
    }

    console.log('Returning patients:', filteredPatients.length);
    res.json(filteredPatients);
  } catch (error) {
    console.error('Error fetching patients:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get patient by ID
// @route   GET /api/admin/patients/:id
// @access  Private/Admin
const getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id).populate('userId', '-password');

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const appointments = await Appointment.find({ patientId: patient._id })
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .sort({ appointmentDate: -1 });

    const medicalRecords = await MedicalRecord.find({ patientId: patient._id })
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .sort({ visitDate: -1 });

    const prescriptions = await Prescription.find({ patientId: patient._id })
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .sort({ createdAt: -1 });

    const billings = await Billing.find({ patientId: patient._id })
      .sort({ createdAt: -1 });

    res.json({
      patient,
      appointments,
      medicalRecords,
      prescriptions,
      billings
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update patient profile
// @route   PUT /api/admin/patients/:id
// @access  Private/Admin
const updatePatient = async (req, res) => {
  try {
    const patient = await Patient.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    ).populate('userId', '-password');

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    res.json({ message: 'Patient updated successfully', patient });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= APPOINTMENT MANAGEMENT =============

// @desc    Get all appointments
// @route   GET /api/admin/appointments
// @access  Private/Admin
const getAllAppointments = async (req, res) => {
  try {
    const { status, date, doctorId, patientId } = req.query;
    let query = {};

    if (status) query.status = status;
    if (doctorId) query.doctorId = doctorId;
    if (patientId) query.patientId = patientId;
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      query.appointmentDate = { $gte: startDate, $lte: endDate };
    }

    const appointments = await Appointment.find(query)
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName phone email' }
      })
      .populate({
        path: 'doctorId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .sort({ appointmentDate: -1 });

    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update appointment status
// @route   PATCH /api/admin/appointments/:id/status
// @access  Private/Admin
const updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.json({ message: 'Appointment status updated', appointment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= BILLING MANAGEMENT =============

const normalizeBillingPayload = (payload = {}, existing = null) => {
  const amount = payload.amount !== undefined ? Number(payload.amount) : undefined;
  const paidAmount = payload.paidAmount !== undefined ? Number(payload.paidAmount) : undefined;

  const resolvedItems = Array.isArray(payload.items) && payload.items.length > 0
    ? payload.items
    : (amount !== undefined
      ? [{
          description: payload.description || 'Consultation charges',
          quantity: 1,
          unitPrice: amount,
          total: amount,
          category: 'consultation'
        }]
      : existing?.items || []);

  const subtotal = payload.subtotal !== undefined
    ? Number(payload.subtotal)
    : (amount !== undefined ? amount : (existing?.subtotal || 0));
  const tax = payload.tax !== undefined ? Number(payload.tax) : (existing?.tax || 0);
  const discount = payload.discount !== undefined ? Number(payload.discount) : (existing?.discount || 0);
  const totalAmount = payload.totalAmount !== undefined
    ? Number(payload.totalAmount)
    : (amount !== undefined ? amount : Math.max(subtotal + tax - discount, 0));
  const resolvedPaidAmount = paidAmount !== undefined ? paidAmount : (existing?.paidAmount || 0);
  const remainingAmount = Math.max(totalAmount - resolvedPaidAmount, 0);

  let paymentStatus = payload.paymentStatus || existing?.paymentStatus || 'pending';
  if (paymentStatus === 'overdue') {
    paymentStatus = remainingAmount > 0 ? 'overdue' : 'paid';
  }
  if (remainingAmount <= 0) {
    paymentStatus = 'paid';
  } else if (resolvedPaidAmount > 0 && paymentStatus === 'pending') {
    paymentStatus = 'partial';
  }

  return {
    patientId: payload.patientId !== undefined ? payload.patientId : existing?.patientId,
    appointmentId: payload.appointmentId !== undefined ? payload.appointmentId : existing?.appointmentId,
    items: resolvedItems,
    subtotal,
    tax,
    discount,
    totalAmount,
    paymentStatus,
    paymentMethod: payload.paymentMethod !== undefined ? payload.paymentMethod : existing?.paymentMethod,
    paidAmount: resolvedPaidAmount,
    remainingAmount,
    paymentDate: payload.paymentDate !== undefined
      ? payload.paymentDate
      : (paymentStatus === 'paid' ? (existing?.paymentDate || new Date()) : existing?.paymentDate),
    dueDate: payload.dueDate !== undefined ? payload.dueDate : existing?.dueDate,
    notes: payload.notes !== undefined
      ? payload.notes
      : (payload.description !== undefined ? payload.description : existing?.notes)
  };
};

// @desc    Get all billings
// @route   GET /api/admin/billings
// @access  Private/Admin
const getAllBillings = async (req, res) => {
  try {
    const { paymentStatus, patientId, startDate, endDate, date } = req.query;
    let query = {};

    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (patientId) query.patientId = patientId;
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else if (date) {
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      query.createdAt = { $gte: dayStart, $lte: dayEnd };
    }

    const billings = await Billing.find(query)
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName phone email' }
      })
      .sort({ createdAt: -1 });

    const formatted = billings.map((bill) => {
      const b = bill.toObject();
      b.patientName = `${b.patientId?.userId?.firstName || ''} ${b.patientId?.userId?.lastName || ''}`.trim();
      b.patientEmail = b.patientId?.userId?.email || '';
      return b;
    });

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create billing
// @route   POST /api/admin/billings
// @access  Private/Admin
const createBilling = async (req, res) => {
  try {
    const payload = normalizeBillingPayload(req.body);
    const billing = await Billing.create(payload);
    res.status(201).json({ message: 'Billing created successfully', billing });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update billing
// @route   PUT /api/admin/billings/:id
// @access  Private/Admin
const updateBilling = async (req, res) => {
  try {
    const existing = await Billing.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Billing not found' });
    }

    const payload = normalizeBillingPayload(req.body, existing);
    const billing = await Billing.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true });

    if (!billing) {
      return res.status(404).json({ message: 'Billing not found' });
    }

    res.json({ message: 'Billing updated successfully', billing });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Send billing payment reminder email (admin-triggered, only after 24h)
// @route   POST /api/admin/billings/:id/remind
// @access  Private/Admin
const sendBillingReminderEmail = async (req, res) => {
  try {
    const bill = await Billing.findById(req.params.id).populate({
      path: 'patientId',
      populate: { path: 'userId', select: 'firstName lastName email' }
    });

    if (!bill) return res.status(404).json({ message: 'Billing not found' });

    const remaining = Math.max(0, Number(bill.remainingAmount ?? (bill.totalAmount || 0) - (bill.paidAmount || 0)));
    if (bill.paymentStatus === 'paid' || bill.paymentStatus === 'cancelled' || remaining === 0) {
      return res.status(400).json({ message: 'This bill is already paid/cancelled' });
    }

    const now = new Date();
    const createdAt = bill.createdAt ? new Date(bill.createdAt) : null;
    const lastSentAt = bill.lastNotificationSentAt ? new Date(bill.lastNotificationSentAt) : null;
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (createdAt && (now.getTime() - createdAt.getTime()) < oneDayMs) {
      return res.status(400).json({ message: 'Reminder can be sent only after 24 hours from bill creation' });
    }

    if (lastSentAt && (now.getTime() - lastSentAt.getTime()) < oneDayMs) {
      return res.status(400).json({ message: 'A reminder was already sent in the last 24 hours' });
    }

    const patientUser = bill.patientId?.userId;
    const to = patientUser?.email;
    if (!to) return res.status(400).json({ message: 'Patient email not found for this bill' });

    const patientName = `${patientUser?.firstName || ''} ${patientUser?.lastName || ''}`.trim() || 'Patient';
    const billRef = bill.billId || `BILL-${String(bill._id).slice(-6).toUpperCase()}`;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const billingUrl = `${frontendUrl}/patient/billing`;

    const subject = `Payment reminder: consultation fee pending (${billRef})`;
    const text = [
      `Hello ${patientName},`,
      '',
      `Your consultation fee payment is pending for more than 24 hours.`,
      `Bill: ${billRef}`,
      `Amount due: INR ${remaining.toFixed(2)}`,
      '',
      `Please login and complete payment: ${billingUrl}`,
      '',
      'Thank you,',
      'Smart Healthcare System'
    ].join('\n');

    const emailResult = await sendEmail({ to, subject, text });

    bill.lastNotificationSentAt = now;
    await bill.save();

    res.json({ message: 'Payment reminder email sent', bill, email: emailResult });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ============= REPORTS =============

// @desc    Generate reports
// @route   GET /api/admin/reports
// @access  Private/Admin
const generateReports = async (req, res) => {
  try {
    const { type, startDate, endDate } = req.query;
    const now = new Date();

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const reportStart = startDate
      ? new Date(startDate)
      : new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const reportEnd = endDate
      ? new Date(endDate)
      : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    if (endDate && reportEnd.getHours() === 0 && reportEnd.getMinutes() === 0 && reportEnd.getSeconds() === 0 && reportEnd.getMilliseconds() === 0) {
      reportEnd.setHours(23, 59, 59, 999);
    }

    const appointmentMatch = { appointmentDate: { $gte: reportStart, $lte: reportEnd } };
    const dateMatch = { createdAt: { $gte: reportStart, $lte: reportEnd } };

    const [
      totalAppointments,
      completedAppointments,
      pendingAppointments,
      cancelledAppointments,
      todayAppointmentsCount,
      totalPrescriptions,
      totalPatientsInSystem,
      totalDoctorsInSystem,
      pendingBillsCount,
      billingStats,
      recentAppointments
    ] = await Promise.all([
      Appointment.countDocuments(appointmentMatch),
      Appointment.countDocuments({ ...appointmentMatch, status: { $in: ['reviewed', 'completed'] } }),
      Appointment.countDocuments({ ...appointmentMatch, status: 'pending' }),
      Appointment.countDocuments({ ...appointmentMatch, status: 'cancelled' }),
      Appointment.countDocuments({ appointmentDate: { $gte: todayStart, $lte: todayEnd } }),
      Prescription.countDocuments(dateMatch),
      Patient.countDocuments(),
      Doctor.countDocuments(),
      Billing.countDocuments({ paymentStatus: 'pending' }),
      Billing.aggregate([
        { $match: { createdAt: { $gte: reportStart, $lte: reportEnd } } },
        {
          $group: {
            _id: null,
            totalBilled: { $sum: '$totalAmount' },
            totalPaid: { $sum: '$paidAmount' }
          }
        }
      ]),
      Appointment.find(appointmentMatch)
        .sort({ appointmentDate: -1 })
        .limit(5)
        .populate({
          path: 'patientId',
          populate: { path: 'userId', select: 'firstName lastName' }
        })
        .populate({
          path: 'doctorId',
          populate: { path: 'userId', select: 'firstName lastName' }
        })
    ]);

    const formattedRecent = recentAppointments.map(apt => ({
      appointmentDate: apt.appointmentDate,
      status: apt.status,
      patientId: {
        firstName: apt.patientId?.userId?.firstName || 'Unknown',
        lastName: apt.patientId?.userId?.lastName || 'Patient'
      },
      doctorId: {
        firstName: apt.doctorId?.userId?.firstName || 'Unknown',
        lastName: apt.doctorId?.userId?.lastName || 'Doctor'
      }
    }));

    const deptStatsRaw = await Appointment.aggregate([
      { $match: appointmentMatch },
      {
        $lookup: {
          from: 'doctors',
          localField: 'doctorId',
          foreignField: '_id',
          as: 'doctor'
        }
      },
      { $unwind: '$doctor' },
      {
        $group: {
          _id: '$doctor.specialization',
          count: { $sum: 1 }
        }
      }
    ]);

    const departmentStats = {};
    deptStatsRaw.forEach(item => {
      departmentStats[item._id || 'General'] = item.count;
    });

    const revenue = billingStats[0] || { totalBilled: 0, totalPaid: 0 };

    res.json({
      totalPatients: totalPatientsInSystem,
      totalDoctors: totalDoctorsInSystem,
      totalAppointments,
      todayAppointments: todayAppointmentsCount,
      pendingBills: pendingBillsCount,
      totalRevenue: revenue.totalPaid,
      totalBilled: revenue.totalBilled,
      totalPaid: revenue.totalPaid,
      recentAppointments: formattedRecent,
      departmentStats,
      summary: {
        totalAppointments,
        completedAppointments,
        pendingAppointments,
        cancelledAppointments,
        totalPrescriptionsIssued: totalPrescriptions,
        totalPatients: totalPatientsInSystem,
        totalDoctors: totalDoctorsInSystem
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get billing analytics and performance
// @route   GET /api/admin/billings/insights
// @access  Private/Admin
const getBillingInsights = async (req, res) => {
  try {
    const months = Math.max(1, Math.min(12, Number(req.query.months || 6)));
    const now = new Date();
    const startWindow = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

    const bills = await Billing.find({
      createdAt: { $gte: startWindow }
    })
      .populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName' }
      })
      .lean();

    const totals = bills.reduce((acc, bill) => {
      acc.totalBilled += bill.totalAmount || 0;
      acc.totalCollected += bill.paidAmount || 0;
      acc.totalOutstanding += Math.max((bill.remainingAmount ?? (bill.totalAmount || 0) - (bill.paidAmount || 0)), 0);

      const isOverdue = bill.dueDate && new Date(bill.dueDate) < now && (bill.paymentStatus !== 'paid' && bill.paymentStatus !== 'cancelled');
      if (isOverdue) {
        acc.overdueBills += 1;
        acc.overdueAmount += Math.max((bill.remainingAmount ?? (bill.totalAmount || 0) - (bill.paidAmount || 0)), 0);
      }
      return acc;
    }, { totalBilled: 0, totalCollected: 0, totalOutstanding: 0, overdueBills: 0, overdueAmount: 0 });

    const collectionRate = totals.totalBilled > 0
      ? Number(((totals.totalCollected / totals.totalBilled) * 100).toFixed(2))
      : 0;

    const monthlyMap = new Map();
    for (let i = 0; i < months; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        key,
        label: d.toLocaleString('en-US', { month: 'short', year: 'numeric' }),
        billed: 0,
        collected: 0,
        outstanding: 0
      });
    }

    bills.forEach((bill) => {
      const created = new Date(bill.createdAt);
      const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap.has(key)) return;
      const bucket = monthlyMap.get(key);
      bucket.billed += bill.totalAmount || 0;
      bucket.collected += bill.paidAmount || 0;
      bucket.outstanding += Math.max((bill.remainingAmount ?? (bill.totalAmount || 0) - (bill.paidAmount || 0)), 0);
    });

    const patientOutstanding = {};
    bills.forEach((bill) => {
      const remaining = Math.max((bill.remainingAmount ?? (bill.totalAmount || 0) - (bill.paidAmount || 0)), 0);
      if (remaining <= 0) return;
      const id = String(bill.patientId?._id || 'unknown');
      if (!patientOutstanding[id]) {
        const fullName = `${bill.patientId?.userId?.firstName || ''} ${bill.patientId?.userId?.lastName || ''}`.trim() || 'Unknown Patient';
        patientOutstanding[id] = { patientId: id, patientName: fullName, amount: 0, bills: 0 };
      }
      patientOutstanding[id].amount += remaining;
      patientOutstanding[id].bills += 1;
    });

    const topOutstandingPatients = Object.values(patientOutstanding)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    res.json({
      range: {
        months,
        startDate: startWindow,
        endDate: now
      },
      kpis: {
        ...totals,
        collectionRate
      },
      monthlyTrend: Array.from(monthlyMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
      topOutstandingPatients
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Check if email already exists
// @route   GET /api/admin/check-email
// @access  Private/Admin
const checkEmailExists = async (req, res) => {
  try {
    const { email } = req.query;
    
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (user) {
      return res.json({ 
        exists: true, 
        message: 'This email is already registered' 
      });
    }

    res.json({ 
      exists: false, 
      message: 'Email is available' 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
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
  generateReports,
  checkEmailExists
};
