const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const morgan = require('morgan');
const session = require('express-session');
const connectDB = require('./config/db');
const createInitialAdmin = require('./utils/createAdmin');
const seedDemoUsers = require('./utils/seedDatabase');
const { startAppointmentMonitor } = require('./utils/appointmentMonitor');
const { startBillingMonitor } = require('./utils/billingMonitor');

// Load env vars
dotenv.config();

// Passport must be required after dotenv so Google OAuth env vars are available.
const passport = require('./config/passport');

const app = express();
const requestBodyLimit = process.env.REQUEST_BODY_LIMIT || '25mb';

// Middleware
const allowedOrigins = (process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3001']
);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser tools or same-origin requests with no Origin header.
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  optionsSuccessStatus: 204
}));

// Increase payload limit to support patient-uploaded base64 report files.
app.use(express.json({ limit: requestBodyLimit }));
app.use(express.urlencoded({ extended: true, limit: requestBodyLimit }));

// Sessions are used only for the short OAuth redirect flow.
const sessionSecret = process.env.SESSION_SECRET || process.env.JWT_SECRET || 'change-me';
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) {
  app.set('trust proxy', 1);
}
app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction
  }
}));
app.use(passport.initialize());
app.use(passport.session());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/doctor', require('./routes/doctor'));
app.use('/api/patient', require('./routes/patient'));
app.use('/api/verify', require('./routes/verify'));

// Test route
app.get('/', (req, res) => {
  res.json({
    message: 'Smart Healthcare Management System API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      auth: '/api/auth',
      admin: '/api/admin',
      doctor: '/api/doctor',
      patient: '/api/patient'
    },
    demoCredentials: {
      admin: {
        username: 'admin',
        password: 'admin123'
      },
      doctor: {
        username: 'doctor',
        password: 'doctor123'
      },
      patient: {
        username: 'patient',
        password: 'patient123'
      }
    }
  });
});

// Error handler (MUST be last)
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({
      message: `Uploaded file is too large. Please upload a smaller file (server limit: ${requestBodyLimit}).`
    });
  }
  res.status(err.status || 500).json({
    message: err.message || 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Ensure DB is connected before running any model queries.
    await connectDB();

    app.listen(PORT, async () => {
      console.log('-------------------------------------------------');
      console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      console.log(`Server URL: http://localhost:${PORT}`);
      console.log(`Request body limit: ${requestBodyLimit}`);
      console.log('-------------------------------------------------');

      // Create initial admin user
      await createInitialAdmin();

      // Seed demo users (doctor and patient)
      await seedDemoUsers();

      // Start background monitor to cancel same-day appointments without prescriptions
      startAppointmentMonitor();

      // Start background monitor for billing notifications
      startBillingMonitor();

      console.log('');
      console.log('System ready to use!');
      console.log('-------------------------------------------------');
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
