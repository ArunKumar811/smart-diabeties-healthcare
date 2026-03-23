const mongoose = require('mongoose');

const medicalRecordSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor'
  },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  visitDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  chiefComplaint: {
    type: String,
    required: true
  },
  diagnosis: {
    type: String
  },
  symptoms: [String],
  vitalSigns: {
    bloodPressure: String,
    temperature: Number,
    heartRate: Number,
    respiratoryRate: Number,
    oxygenSaturation: Number,
    glucose: Number,
    weight: Number
  },
  glucoseMonitoring: {
    testDate: Date,
    fastingPlasmaGlucose: Number,
    postprandialGlucose: Number,
    randomBloodGlucose: Number,
    hba1c: Number,
    serumInsulin: Number,
    ogttResult: Number,
    age: Number,
    gender: String,
    remarks: String
  },
  labTests: [{
    testName: String,
    result: String,
    date: Date,
    normalRange: String
  }],
  treatmentPlan: {
    type: String
  },
  followUpDate: {
    type: Date
  },
  documents: [{
    fileName: String,
    fileUrl: String,
    fileType: String,
    uploadDate: {
      type: Date,
      default: Date.now
    }
  }],
  imageUrl: {
    type: String
  },
  notes: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('MedicalRecord', medicalRecordSchema);
