const express = require('express');
const router = express.Router();
const passport = require('passport');
const { register, login, getMe, updateProfile, redirectOAuthSuccess, redirectOAuthError } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);

// Google OAuth (redirect flow)
router.get('/google', (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(500).json({ message: 'Google OAuth is not configured on the server' });
  }
  if (req.query.redirect && req.session) {
    req.session.oauthRedirect = String(req.query.redirect);
  }
  next();
}, passport.authenticate('google', { scope: ['profile', 'email'], prompt: 'select_account' }));

router.get('/google/callback', (req, res, next) => {
  passport.authenticate('google', { session: false }, (err, user) => {
    if (err || !user) {
      return redirectOAuthError(req, res, err?.message || 'oauth_failed');
    }
    return redirectOAuthSuccess(req, res, user);
  })(req, res, next);
});

router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

module.exports = router;
