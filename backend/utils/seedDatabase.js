const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');

const seedDemoUsers = async () => {
  try {
    console.log('🌱 Seeding demo users...');

    // Check if demo users already exist
    const demoDoctor = await User.findOne({ username: 'doctor' });
    const demoPatient = await User.findOne({ username: 'patient' });

    if (demoDoctor && demoPatient) {
      console.log('ℹ️  Demo users already exist');
      return;
    }

    // Create Demo Doctor
    if (!demoDoctor) {
      const doctorUser = await User.create({
        username: 'doctor',
        email: 'doctor@healthcare.com',
        password: 'doctor123',
        role: 'doctor',
        firstName: 'Sarah',
        lastName: 'Johnson',
        phone: '+1987654321',
        gender: 'female',
        dateOfBirth: '1985-05-15',
        address: {
          street: '456 Medical Plaza',
          city: 'Los Angeles',
          state: 'CA',
          zipCode: '90001',
          country: 'USA'
        }
      });

      await Doctor.create({
        userId: doctorUser._id,
        specialization: 'Cardiology',
        qualification: 'MD, MBBS, Fellowship in Cardiology',
        experience: 12,
        licenseNumber: 'MED-CA-123456',
        department: 'Cardiology',
        consultationFee: 200,
        schedule: [
          {
            day: 'Monday',
            startTime: '09:00',
            endTime: '17:00',
            isAvailable: true
          },
          {
            day: 'Tuesday',
            startTime: '09:00',
            endTime: '17:00',
            isAvailable: true
          },
          {
            day: 'Wednesday',
            startTime: '09:00',
            endTime: '17:00',
            isAvailable: true
          },
          {
            day: 'Thursday',
            startTime: '09:00',
            endTime: '17:00',
            isAvailable: true
          },
          {
            day: 'Friday',
            startTime: '09:00',
            endTime: '15:00',
            isAvailable: true
          }
        ],
        bio: 'Experienced cardiologist specializing in heart disease prevention and treatment.',
        languages: ['English', 'Spanish']
      });

      console.log('✅ Demo doctor created');
    }

    // Create Demo Patient
    if (!demoPatient) {
      const patientUser = await User.create({
        username: 'patient',
        email: 'patient@healthcare.com',
        password: 'patient123',
        role: 'patient',
        firstName: 'John',
        lastName: 'Smith',
        phone: '+1555123456',
        gender: 'male',
        dateOfBirth: '1990-08-20',
        address: {
          street: '789 Oak Avenue',
          city: 'Chicago',
          state: 'IL',
          zipCode: '60601',
          country: 'USA'
        }
      });

      await Patient.create({
        userId: patientUser._id,
        bloodGroup: 'A+',
        height: 175,
        weight: 75,
        emergencyContact: {
          name: 'Jane Smith',
          relationship: 'Spouse',
          phone: '+1555987654'
        },
        allergies: ['Penicillin'],
        currentMedications: ['Aspirin 100mg daily']
      });

      console.log('✅ Demo patient created');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📝 DEMO CREDENTIALS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('👨‍⚕️  DOCTOR');
    console.log('   Username : doctor');
    console.log('   Password : doctor123');
    console.log('');
    console.log('🏥 PATIENT');
    console.log('   Username : patient');
    console.log('   Password : patient123');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  } catch (error) {
    console.error('❌ Error seeding demo users:', error.message);
  }
};

module.exports = seedDemoUsers;