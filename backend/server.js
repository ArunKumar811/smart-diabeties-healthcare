const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');
const createInitialAdmin = require('./utils/createAdmin');
const seedDemoUsers = require('./utils/seedDatabase');
const { startAppointmentMonitor } = require('./utils/appointmentMonitor');

// Load env vars
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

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
  res.status(err.status || 500).json({ 
    message: err.message || 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, async () => {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  console.log(`📍 Server URL: http://localhost:${PORT}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  // Create initial admin user
  await createInitialAdmin();
  
  // Seed demo users (doctor and patient)
  await seedDemoUsers();

  // Start background monitor to cancel same-day appointments without prescriptions
  startAppointmentMonitor();
  
  console.log('');
  console.log('✨ System ready to use!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
});