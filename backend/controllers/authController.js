const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');
const generateToken = require('../utils/generateToken');

const getFrontendOAuthCallbackUrl = (req) => {
  const fromSession = req.session?.oauthRedirect;
  const fromEnv = process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL.replace(/\/$/, '')}/oauth/callback` : null;
  const fallback = 'http://localhost:3000/oauth/callback';

  const candidate = fromSession || fromEnv || fallback;
  if (candidate.includes('/oauth/callback')) return candidate;
  return `${String(candidate).replace(/\/$/, '')}/oauth/callback`;
};

const redirectOAuthSuccess = (req, res, user) => {
  const token = generateToken(user._id, user.role);
  const redirectTo = `${getFrontendOAuthCallbackUrl(req)}#token=${encodeURIComponent(token)}`;

  if (req.session) {
    delete req.session.oauthRedirect;
  }

  res.set('Cache-Control', 'no-store');
  return res.redirect(redirectTo);
};

const redirectOAuthError = (req, res, message) => {
  const redirectTo = `${getFrontendOAuthCallbackUrl(req)}#error=${encodeURIComponent(message || 'oauth_failed')}`;

  if (req.session) {
    delete req.session.oauthRedirect;
  }

  res.set('Cache-Control', 'no-store');
  return res.redirect(redirectTo);
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { username, email, password, role, firstName, lastName, phone, dateOfBirth, gender, address } = req.body;

    // Check if username already exists
    const usernameExists = await User.findOne({ username });
    if (usernameExists) {
      return res.status(400).json({ message: 'Username already taken' });
    }

    // Check if email already exists
    const emailExists = await User.findOne({ email });
    if (emailExists) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    // Create user
    const user = await User.create({
      username,
      email,
      password,
      role,
      firstName,
      lastName,
      phone,
      dateOfBirth,
      gender,
      address
    });

    // Create role-specific profile
    if (role === 'patient') {
      await Patient.create({
        userId: user._id,
        bloodGroup: req.body.bloodGroup,
        emergencyContact: req.body.emergencyContact
      });
    } else if (role === 'doctor') {
      await Doctor.create({
        userId: user._id,
        specialization: req.body.specialization,
        qualification: req.body.qualification,
        experience: req.body.experience,
        licenseNumber: req.body.licenseNumber,
        department: req.body.department,
        consultationFee: req.body.consultationFee
      });
    }

    if (user) {
      res.status(201).json({
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        token: generateToken(user._id, user.role)
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // Check for user by username
    const user = await User.findOne({ username });

    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({ message: 'Your account has been deactivated' });
    }

    // Check password
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    res.json({
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      token: generateToken(user._id, user.role)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const userData = {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      dateOfBirth: user.dateOfBirth,
      gender: user.gender
    };

    // Add role-specific profile data
    if (user.role === 'doctor') {
      const doctorProfile = await Doctor.findOne({ userId: user._id });
      userData.doctorProfile = doctorProfile;
    } else if (user.role === 'patient') {
      const patientProfile = await Patient.findOne({ userId: user._id });
      userData.patientProfile = patientProfile;
    }

    res.json(userData);
  } catch (error) {
    console.error('Get Me Error:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.firstName = req.body.firstName || user.firstName;
      user.lastName = req.body.lastName || user.lastName;
      user.phone = req.body.phone || user.phone;
      user.dateOfBirth = req.body.dateOfBirth || user.dateOfBirth;
      user.gender = req.body.gender || user.gender;
      user.address = req.body.address || user.address;

      if (req.body.password) {
        user.password = req.body.password;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        username: updatedUser.username,
        email: updatedUser.email,
        role: updatedUser.role,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        phone: updatedUser.phone
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  redirectOAuthSuccess,
  redirectOAuthError
};
