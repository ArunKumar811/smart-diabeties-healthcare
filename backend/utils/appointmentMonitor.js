const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');

/**
 * Utility to parse HH:mm or HH:mm AM/PM to minutes since midnight
 */
const parseTimeToMinutes = (timeText) => {
  if (!timeText || typeof timeText !== 'string') return null;
  const text = timeText.trim().toUpperCase();

  const ampmMatch = text.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]);
    const minute = Number(ampmMatch[2]);
    const ampm = ampmMatch[3];
    if (ampm === 'AM') {
      if (hour === 12) hour = 0;
    } else if (hour !== 12) {
      hour += 12;
    }
    return (hour * 60) + minute;
  }

  const hhmmMatch = text.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmmMatch) {
    const hour = Number(hhmmMatch[1]);
    const minute = Number(hhmmMatch[2]);
    return (hour * 60) + minute;
  }

  return null;
};

// Runs every 15 minutes by default
const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;

const startAppointmentMonitor = (intervalMs = DEFAULT_INTERVAL_MS) => {
  const runCheck = async () => {
    try {
      const now = new Date();
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      
      const oneWeekLater = new Date(now);
      oneWeekLater.setDate(oneWeekLater.getDate() + 7);
      oneWeekLater.setHours(23, 59, 59, 999);

      // Find pending appointments in the next 7 days
      const candidates = await Appointment.find({
        appointmentDate: { $gte: startOfDay, $lte: oneWeekLater },
        status: 'pending'
      }).populate('doctorId');

      const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      for (const appt of candidates) {
        const doc = appt.doctorId;
        if (!doc) continue;

        const apptDate = new Date(appt.appointmentDate);
        const dayIndex = apptDate.getDay();
        const dayName = weekDays[dayIndex];

        // Find schedule for that day
        const scheduleForDay = (doc.schedule || []).find(
          (s) => s.day && s.day.toLowerCase() === dayName.toLowerCase()
        );

        let shouldCancel = false;
        let cancelReason = '';

        if (!scheduleForDay || !scheduleForDay.isAvailable) {
          shouldCancel = true;
          cancelReason = `Doctor is no longer available on ${dayName}.`;
        } else {
          const docStart = parseTimeToMinutes(scheduleForDay.startTime);
          const docEnd = parseTimeToMinutes(scheduleForDay.endTime);
          const apptStart = parseTimeToMinutes(appt.timeSlot?.startTime);
          const apptEnd = parseTimeToMinutes(appt.timeSlot?.endTime);

          if (docStart !== null && docEnd !== null && apptStart !== null && apptEnd !== null) {
            if (apptStart < docStart || apptEnd > docEnd) {
              shouldCancel = true;
              cancelReason = `Appointment time (${appt.timeSlot.startTime}-${appt.timeSlot.endTime}) is outside doctor's updated schedule (${scheduleForDay.startTime}-${scheduleForDay.endTime}).`;
            }
          }
        }

        // Also check if the appointment time for TODAY has already passed
        const isToday = apptDate.toDateString() === now.toDateString();
        if (isToday && !shouldCancel) {
          const [endH, endM] = (appt.timeSlot && appt.timeSlot.endTime)
            ? appt.timeSlot.endTime.split(':').map(Number)
            : [23, 59];
          
          const expiryTime = new Date(now);
          expiryTime.setHours(endH, endM, 0, 0);

          if (now > expiryTime) {
            shouldCancel = true;
            cancelReason = 'Appointment time slot has passed.';
          }
        }

        if (shouldCancel) {
          await Appointment.findByIdAndUpdate(appt._id, {
            status: 'cancelled',
            cancellationReason: cancelReason,
            cancelledBy: null // System cancellation
          });

          console.log(`[Monitor] Cancelled Appointment ${appt._id}: ${cancelReason}`);
          // Note: In a real system, we'd trigger an SMS/Email notification microservice here.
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
