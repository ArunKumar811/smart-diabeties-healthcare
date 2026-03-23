const User = require('../models/User');

const createInitialAdmin = async () => {
  try {
    // Check if admin already exists
    const adminExists = await User.findOne({ username: 'admin' });

    if (adminExists) {
      console.log('ℹ️  Initial admin already exists');
      return;
    }

    // Create initial admin user
    const admin = await User.create({
      username: 'admin',
      email: 'admin@healthcare.com',
      password: 'admin123',
      role: 'admin',
      firstName: 'Hospital',
      lastName: 'Admin',
      phone: '+1234567890',
      gender: 'male',
      isActive: true,
      address: {
        street: '123 Admin Street',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'USA'
      }
    });

  } catch (error) {
    console.error('❌ Error creating initial admin:', error.message);
  }
};

module.exports = createInitialAdmin;