const Billing = require('../models/Billing');

/**
 * Logic to check for pending bills more than 24 hours old and send notifications.
 * Runs on a specified interval.
 */
const DEFAULT_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

const startBillingMonitor = (intervalMs = DEFAULT_INTERVAL_MS) => {
  const runCheck = async () => {
    try {
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Find bills that are:
      // 1. Pending
      // 2. Created more than 24 hours ago
      // 3. Haven't been notified in the last 24 hours (to allow daily reminders if still pending)
      const pendingBills = await Billing.find({
        paymentStatus: 'pending',
        createdAt: { $lte: oneDayAgo },
        $or: [
          { lastNotificationSentAt: { $exists: false } },
          { lastNotificationSentAt: null },
          { lastNotificationSentAt: { $lte: oneDayAgo } }
        ]
      }).populate({
        path: 'patientId',
        populate: { path: 'userId', select: 'firstName lastName phone' }
      });

      console.log(`[BillingMonitor] Checking for pending bills... Found ${pendingBills.length} candidates.`);

      for (const bill of pendingBills) {
        const patient = bill.patientId;
        if (!patient || !patient.userId) {
          console.warn(`[BillingMonitor] Patient or User not found for bill ${bill.billId}`);
          continue;
        }

        const phone = patient.userId.phone;
        const name = `${patient.userId.firstName} ${patient.userId.lastName}`;

        // SIMULATED NOTIFICATION
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log(`[SMS NOTIFICATION]`);
        console.log(`To: ${name} (${phone})`);
        console.log(`Message: plz pay the bill. Your payment for Bill ID ${bill.billId} (Amount: ${bill.totalAmount}) is pending for more than 24 hours. Please clear it at your earliest convenience.`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

        // Update last notification sent time
        bill.lastNotificationSentAt = now;
        await bill.save();
      }
    } catch (err) {
      console.error('[BillingMonitor] Error:', err);
    }
  };

  // Run initial check after a short delay to allow server setup
  setTimeout(runCheck, 5000);
  
  const timer = setInterval(runCheck, intervalMs);
  console.log(`[BillingMonitor] Service started. Interval: ${intervalMs / 60000} minutes.`);

  return () => clearInterval(timer);
};

module.exports = { startBillingMonitor };
