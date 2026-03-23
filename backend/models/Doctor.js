const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  specialization: {
    type: String,
    required: true
  },
  qualification: {
    type: String,
    required: true
  },
  experience: {
    type: Number,
    required: true
  },
  licenseNumber: {
    type: String,
    required: true,
    unique: true
  },
  hospital: {
    type: String,
    default: 'Smart Healthcare System'
  },
  department: {
    type: String,
    required: true
  },
  consultationFee: {
    type: Number,
    required: true
  },
  schedule: [{
    day: {
      type: String,
      enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    },
    startTime: String,
    endTime: String,
    isAvailable: {
      type: Boolean,
      default: true
    }
  }],
  // Number of discrete consultation slots per day (default 10)
  slotsPerDay: {
    type: Number,
    default: 10,
    min: 1,
    max: 10
  },
  // Duration of each slot in minutes (informational)
  slotDurationMinutes: {
    type: Number,
    default: 30
  },
  rating: {
    type: Number,
    default: 0
  },
  totalPatients: {
    type: Number,
    default: 0
  },
  bio: {
    type: String,
    default: ''
  },
  awards: [String],
  languages: [String]
  ,
  // Optional base64 data URI or file path to doctor's handwritten signature image
  signature: {
    type: String,
    default: ''
  },
  // Optional hospital stamp/seal image (base64 or path)
  stampImage: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Doctor', doctorSchema);
