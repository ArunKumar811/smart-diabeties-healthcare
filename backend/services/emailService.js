let nodemailer = null;

try {
  // Optional dependency: if it's not installed, we'll fall back to simulation.
  // eslint-disable-next-line global-require
  nodemailer = require('nodemailer');
} catch (err) {
  nodemailer = null;
}

const getEmailFrom = () => process.env.EMAIL_FROM || process.env.SMTP_FROM || '';

const isEmailConfigured = () => {
  const host = process.env.SMTP_HOST;
  const from = getEmailFrom();
  return Boolean(nodemailer && host && from);
};

const getTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined
  });
};

const sendEmail = async ({ to, subject, text, html }) => {
  const from = getEmailFrom() || 'no-reply@smart-healthcare.local';
  const simulate = String(process.env.EMAIL_SIMULATE || '').toLowerCase() === 'true';

  if (simulate || !isEmailConfigured()) {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('[EMAIL NOTIFICATION]');
    console.log(`To: ${to}`);
    console.log(`From: ${from}`);
    console.log(`Subject: ${subject}`);
    console.log(`Text: ${text || ''}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return { simulated: true };
  }

  const transporter = getTransporter();
  const info = await transporter.sendMail({ from, to, subject, text, html });
  return { simulated: false, messageId: info?.messageId || null };
};

module.exports = {
  isEmailConfigured,
  sendEmail
};

