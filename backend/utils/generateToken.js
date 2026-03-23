const jwt = require('jsonwebtoken');

/**
 * Generate JWT token
 * @param {string} userId - MongoDB user ID
 * @param {string} role - User role (admin | doctor | patient)
 * @returns {string} JWT token
 */
const generateToken = (userId, role) => {
  // Ensure expiresIn is always valid
  const expiresIn = process.env.JWT_EXPIRE || '1h';

  return jwt.sign(
    {
      id: userId,
      role: role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: expiresIn, // must be number (seconds) or string like "1h", "30d"
    }
  );
};

module.exports = generateToken;
