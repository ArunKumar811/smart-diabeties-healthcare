const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Billing = require('./models/Billing');
const Patient = require('./models/Patient');
const User = require('./models/User');
const { startBillingMonitor } = require('./utils/billingMonitor');

dotenv.config();

const testMonitor = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart-healthcare');
        console.log('Connected to MongoDB');

        // Find a patient
        const patient = await Patient.findOne().populate('userId');
        if (!patient) {
            console.error('No patient found to run test');
            process.exit(1);
        }

        console.log(`Using patient: ${patient.userId.firstName} ${patient.userId.lastName}`);

        // Create a fake bill from 2 days ago
        const twoDaysAgo = new Date();
        twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

        const testBill = new Billing({
            patientId: patient._id,
            items: [{
                description: 'Test Consultation',
                quantity: 1,
                unitPrice: 500,
                total: 500,
                category: 'consultation'
            }],
            subtotal: 500,
            totalAmount: 500,
            paymentStatus: 'pending',
            createdAt: twoDaysAgo
        });

        await testBill.save();
        // Manually update createdAt because Mongoose timestamps might override it on save
        await Billing.findByIdAndUpdate(testBill._id, { createdAt: twoDaysAgo });
        
        console.log(`Created test bill ${testBill.billId} with date ${twoDaysAgo.toISOString()}`);

        // Start monitor (it will run once after 5s)
        console.log('Starting monitor for one-time check...');
        startBillingMonitor();

        // Wait for check to finish (6s should be enough)
        console.log('Waiting for monitor to process...');
        await new Promise(resolve => setTimeout(resolve, 7000));

        // Verify notification flag
        const updatedBill = await Billing.findById(testBill._id);
        if (updatedBill.lastNotificationSentAt) {
            console.log('✅ SUCCESS: Bill was notified at', updatedBill.lastNotificationSentAt);
        } else {
            console.error('❌ FAILURE: Bill was NOT notified');
        }

        // Cleanup
        await Billing.findByIdAndDelete(testBill._id);
        console.log('Cleanup done.');

        await mongoose.disconnect();
        console.log('Disconnected');
        process.exit(0);
    } catch (err) {
        console.error('Test error:', err);
        process.exit(1);
    }
};

testMonitor();
