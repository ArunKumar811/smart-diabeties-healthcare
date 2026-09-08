const mongoose = require('mongoose');

const billingSchema = new mongoose.Schema({
  billId: {
    type: String,
    unique: true
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Patient',
    required: true
  },
  appointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  items: [{
    description: {
      type: String,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      default: 1
    },
    unitPrice: {
      type: Number,
      required: true
    },
    total: {
      type: Number,
      required: true
    },
    category: {
      type: String,
      enum: ['consultation', 'medicine', 'test', 'procedure', 'room', 'other']
    }
  }],
  subtotal: {
    type: Number,
    required: true
  },
  tax: {
    type: Number,
    default: 0
  },
  discount: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'partial', 'paid', 'overdue', 'cancelled'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'online', 'insurance', 'cheque']
  },
  paidAmount: {
    type: Number,
    default: 0
  },
  remainingAmount: {
    type: Number
  },
  paymentDate: {
    type: Date
  },
  razorpayOrderId: {
    type: String
  },
  razorpayOrderAmount: {
    type: Number
  },
  razorpayPaymentId: {
    type: String
  },
  razorpaySignature: {
    type: String
  },
  razorpayVerifiedAt: {
    type: Date
  },
  dueDate: {
    type: Date
  },
  notes: {
    type: String
  },
  lastNotificationSentAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Generate unique bill ID
billingSchema.pre('save', async function() {
  if (!this.billId) {
    const count = await mongoose.model('Billing').countDocuments();
    this.billId = `BILL${String(count + 1).padStart(6, '0')}`;
  }
  
  // Calculate remaining amount
  this.remainingAmount = this.totalAmount - this.paidAmount;

  // Auto-mark overdue if dueDate has passed and bill is not fully paid/cancelled
  if (
    this.dueDate &&
    this.dueDate < new Date() &&
    this.paymentStatus !== 'paid' &&
    this.paymentStatus !== 'cancelled'
  ) {
    this.paymentStatus = 'overdue';
  }
});

module.exports = mongoose.model('Billing', billingSchema);
