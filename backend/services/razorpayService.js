const Razorpay = require('razorpay');
const crypto = require('crypto');

let razorpayClient = null;

const getRazorpayKeyId = () => process.env.RAZORPAY_KEY_ID || '';
const getRazorpayKeySecret = () => process.env.RAZORPAY_KEY_SECRET || '';

const getRazorpayClient = () => {
  const keyId = getRazorpayKeyId();
  const keySecret = getRazorpayKeySecret();

  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials are not configured in environment');
  }

  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret
    });
  }

  return razorpayClient;
};

const createRazorpayOrder = async ({ amountInRupees, receipt, notes = {} }) => {
  const amountInPaise = Math.round(Number(amountInRupees) * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
    throw new Error('Invalid Razorpay order amount');
  }

  const client = getRazorpayClient();
  return client.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
    notes
  });
};

const verifyRazorpaySignature = ({ orderId, paymentId, signature }) => {
  const secret = getRazorpayKeySecret();
  if (!secret) return false;
  const payload = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  return expectedSignature === signature;
};

module.exports = {
  getRazorpayKeyId,
  createRazorpayOrder,
  verifyRazorpaySignature
};
