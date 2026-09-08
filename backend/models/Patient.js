const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  patientId: {
    type: String,
    required: false, // Changed to false, will be auto-generated
    unique: true,
    sparse: true // Allow null for sparse uniqueness
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  // Basic patient identity fields (also shown on patient side)
  name: {
    type: String,
    required: false,
    trim: true
  },
  age: {
    type: Number
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other']
  },
  height: {
    type: Number // in cm
  },
  weight: {
    type: Number // in kg
  },
  emergencyContact: {
    name: String,
    relationship: String,
    phone: String
  },
  medicalHistory: [{
    condition: String,
    diagnosedDate: Date,
    status: {
      type: String,
      enum: ['active', 'resolved', 'chronic']
    }
  }],
  allergies: [String],
  currentMedications: [String],
  insuranceInfo: {
    provider: String,
    policyNumber: String,
    validUntil: Date
  }
  ,
  // Patient self-entered health data entries (used by /patient/health-data APIs)
  healthData: [{
    date: {
      type: Date,
      default: Date.now
    },
    testDate: Date,
    fastingPlasmaGlucose: Number,
    postprandialGlucose: Number,
    randomBloodGlucose: Number,
    hba1c: Number,
    serumInsulin: Number,
    ogttResult: Number,
    age: Number,
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other']
    },
    remarks: String,
    imageUrl: String,
    status: {
      type: String,
      default: 'Pending Review'
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor'
    }
  }]
  ,
  // References to related historical records for quick access
  visits: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicalRecord'
  }],
  prescriptions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription'
  }],
  // Structured lab reports for sugar (diabetes) tests
  labReports: [{
    reportId: {
      type: String
    },
    // Basic patient & report info (copy for quick access)
    patientName: String,
    patientAge: Number,
    patientGender: String,
    patientIdText: String,
    doctorName: String,
    labName: String,
    sampleCollectedDate: Date,
    reportDate: Date,
    testType: String,
    fastingStatus: {
      type: String,
      enum: ['Fasting', 'Non-Fasting', 'Unknown'],
      default: 'Unknown'
    },
    // Core blood sugar tests
    tests: {
      fbs: {
        result: Number,
        unit: { type: String, default: 'mg/dL' },
        referenceRange: { type: String, default: '70-99' }
      },
      ppbs: {
        result: Number,
        unit: { type: String, default: 'mg/dL' },
        referenceRange: { type: String, default: '<140' }
      },
      rbs: {
        result: Number,
        unit: { type: String, default: 'mg/dL' },
        referenceRange: { type: String, default: '<140' }
      },
      hba1c: {
        result: Number,
        unit: { type: String, default: '%' },
        referenceRange: { type: String, default: '<5.7' }
      }
    },
    notes: String,
    documents: [{
      fileName: String,
      fileUrl: String,
      fileType: String,
      uploadDate: { type: Date, default: Date.now }
    }]
  }]
}, {
  timestamps: true
});

// Generate unique patient ID before saving
patientSchema.pre('save', async function () {
  try {
    // Only generate if patientId is not set
    if (!this.patientId) {
      const Patient = this.constructor;

      // Find the highest patient number from existing patientIds
      const lastPatient = await Patient.findOne()
        .sort({ createdAt: -1 })
        .lean();

      let nextNumber = 1;

      if (lastPatient && lastPatient.patientId) {
        // Extract the number from patientId (e.g., "PAT000002" -> 2)
        const match = lastPatient.patientId.match(/PAT(\d+)/);
        if (match) {
          nextNumber = parseInt(match[1], 10) + 1;
        }
      } else {
        // Count existing patient records as fallback
        const count = await Patient.countDocuments();
        nextNumber = count + 1;
      }

      // Ensure uniqueness - check if this patientId already exists
      let patientId = `PAT${String(nextNumber).padStart(6, '0')}`;
      let attempts = 0;
      const maxAttempts = 10;

      while (await Patient.exists({ patientId }) && attempts < maxAttempts) {
        nextNumber++;
        patientId = `PAT${String(nextNumber).padStart(6, '0')}`;
        attempts++;
      }

      if (attempts >= maxAttempts) {
        throw new Error('Unable to generate unique patientId after multiple attempts');
      }

      this.patientId = patientId;
      console.log(`Generated unique patientId: ${this.patientId} for patient number ${nextNumber}`);
    }
  } catch (error) {
    console.error('Error in patient pre-save hook:', error);
    throw error;
  }
});

module.exports = mongoose.model('Patient', patientSchema);
