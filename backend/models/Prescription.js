const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  prescriptionId: {
    type: String,
    unique: true
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true
  },
  doctorLicenseNumber: {
    type: String
  },
  doctorNameSnapshot: {
    type: String
  },
  doctorSignature: {
    type: String
  },
  doctorStampImage: {
    type: String
  },
  // Optional per-prescription doctor seal/signature image (data URI or URL)
  doctorSealImage: {
    type: String
  },
  // Optional patient image included with the prescription (data URI or URL)
  patientImage: {
    type: String
  },
  hospital: {
    type: String,
    default: 'Smart Healthcare System'
  },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  medicalRecordId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicalRecord'
  },
  medications: [{
    medicineName: {
      type: String,
      required: true
    },
    dosage: {
      type: String,
      required: true
    },
    frequency: {
      type: String
    },
    duration: {
      type: String,
      required: true
    },
    instructions: {
      type: String
    },
    medicineType: {
      type: String,
      enum: ['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops', 'inhaler']
    }
  }],
  diagnosis: {
    type: String
  },
  // Notes provided by doctor (frontend uses 'notes')
  notes: {
    type: String
  },
  additionalInstructions: {
    type: String
  },
  followUpDays: {
    type: Number
  },
  downloaded: {
    type: Boolean,
    default: false
  },
  sentAt: {
    type: Date
  },
  validUntil: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual to expose medicines for frontend compatibility
prescriptionSchema.virtual('medicines').get(function() {
  if (!this.medications) return [];
  return this.medications.map(m => ({
    name: m.medicineName,
    dosage: m.dosage,
    frequency: m.frequency,
    duration: m.duration,
    instructions: m.instructions,
    medicineType: m.medicineType
  }));
});

// Generate unique prescription ID
prescriptionSchema.pre('save', async function() {
  if (!this.prescriptionId) {
    const count = await mongoose.model('Prescription').countDocuments();
    this.prescriptionId = `PRX${String(count + 1).padStart(6, '0')}`;
  }
});

module.exports = mongoose.model('Prescription', prescriptionSchema);
