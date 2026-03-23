const Appointment = require('../models/Appointment');

// Runs every 15 minutes by default
const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;

const startAppointmentMonitor = (intervalMs = DEFAULT_INTERVAL_MS) => {
  const runCheck = async () => {
    try {
      const now = new Date();
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);

      // Find appointments scheduled for today, still in pending state, and without a prescription
      const candidates = await Appointment.find({
        appointmentDate: { $gte: startOfDay, $lte: endOfDay },
        status: 'pending',
        $or: [
          { prescription: { $exists: false } },
          { prescription: null }
        ]
      });

      for (const appt of candidates) {
        const apptDate = new Date(appt.appointmentDate);

        // Parse end time from timeSlot.endTime (format HH:mm)
        const [endH, endM] = (appt.timeSlot && appt.timeSlot.endTime)
          ? appt.timeSlot.endTime.split(':').map(Number)
          : [23, 59];

        apptDate.setHours(endH, endM, 0, 0);

        // If the end time has passed, cancel the appointment
        if (now > apptDate) {
          await Appointment.findByIdAndUpdate(appt._id, {
            status: 'cancelled',
            cancellationReason: 'No prescription was added by doctor for this appointment',
            cancelledBy: null
          });

          console.log(`Appointment ${appt._id} for ${appt.patientId} cancelled (no prescription)`);
        }
      }
    } catch (err) {
      console.error('Appointment monitor error:', err);
    }
  };

  // Run immediately, then on interval
  runCheck();
  const timer = setInterval(runCheck, intervalMs);

  return () => clearInterval(timer);
};

module.exports = { startAppointmentMonitor };
