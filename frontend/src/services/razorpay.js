export const loadRazorpayScript = () => new Promise((resolve) => {
  if (window.Razorpay) {
    resolve(true);
    return;
  }

  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.async = true;
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});

export const openRazorpayCheckout = ({ key, order, prefill = {}, notes = {} }) =>
  new Promise((resolve, reject) => {
    if (!window.Razorpay) {
      reject(new Error('Razorpay SDK not loaded'));
      return;
    }

    const razorpay = new window.Razorpay({
      key,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: 'Smart Healthcare',
      description: 'Bill Payment',
      order_id: order.id,
      prefill,
      notes,
      method: {
        upi: true,
        card: true,
        netbanking: true,
        wallet: true,
        emi: true
      },
      recurring: '0',
      timeout: 600,
      upi: {
        vpa: true,  // Enable VPA (UPI ID) collection
        flow: 'collect'  // Use collect flow instead of redirect
      },
      theme: {
        color: '#1D4ED8'
      },
      handler: (response) => resolve(response),
      modal: {
        ondismiss: () => reject(new Error('Payment cancelled'))
      }
    });

    razorpay.on('payment.failed', (response) => {
      // For failure, we resolve with error info so the caller can still trigger a "failed" receipt download
      resolve({
        error: true,
        message: response.error.description,
        order_id: response.error.metadata.order_id,
        payment_id: response.error.metadata.payment_id
      });
    });

    razorpay.open();
  });
