const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  appointmentId: {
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
  appointmentDate: {
    type: Date,
    required: true
  },
  // Date-only key (YYYY-MM-DD) used for UI display (avoids timezone shifting issues).
  appointmentDay: {
    type: String,
    trim: true
  },
  timeSlot: {
    startTime: {
      type: String,
      required: true
    },
    endTime: {
      type: String,
      required: true
    }
  },
  slotIndex: {
    type: Number,
    min: 0
  },
  reason: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'reviewed', 'completed', 'cancelled', 'no-show'],
    default: 'pending'
  },
  type: {
    type: String,
    enum: ['regular', 'follow-up', 'emergency'],
    default: 'regular'
  },
  symptoms: [String],
  notes: {
    type: String
  },
  prescription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription'
  },
  // Auto-completion tracking (set when doctor creates prescription)
  appointmentEndTime: {
    type: Date,
    default: null
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  // Cancellation with scheduling window
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  cancellationReason: {
    type: String
  },
  cancellationScheduledTime: {
    type: Date,
    default: null
  },
  cancellationWindow: {
    type: Number,
    default: 24,
    description: 'Hours before appointment in which cancellation is allowed (default: 24 hours)'
  }
}, {
  timestamps: true
});

// Generate unique appointment ID
appointmentSchema.pre('save', async function() {
  if (!this.appointmentId) {
    const count = await mongoose.model('Appointment').countDocuments();
    this.appointmentId = `APT${String(count + 1).padStart(6, '0')}`;
  }
});

module.exports = mongoose.model('Appointment', appointmentSchema);
