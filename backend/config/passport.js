const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const User = require('../models/User');
const Patient = require('../models/Patient');

function splitName(displayName = '') {
  const parts = String(displayName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'User', lastName: 'User' };
  if (parts.length === 1) return { firstName: parts[0], lastName: 'User' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

async function buildUniqueUsername(base) {
  const sanitized = String(base || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 20) || 'user';

  let username = sanitized;
  let attempt = 0;
  while (await User.exists({ username })) {
    attempt += 1;
    username = `${sanitized}${attempt}`.slice(0, 20);
    if (attempt > 50) {
      username = `${sanitized}${Date.now()}`.slice(0, 20);
      break;
    }
  }
  return username;
}

const backendUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5000}`;
const googleCallbackUrl = process.env.GOOGLE_CALLBACK_URL || `${backendUrl}/api/auth/google/callback`;

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: googleCallbackUrl,
        passReqToCallback: true
      },
      async (req, accessToken, refreshToken, profile, done) => {
      try {
        const googleId = profile.id;
        const email = profile.emails?.[0]?.value?.toLowerCase();

        if (!email) return done(new Error('Google account email not available'));

        let user = await User.findOne({ $or: [{ googleId }, { email }] });

        if (user && !user.isActive) {
          return done(new Error('Your account has been deactivated'));
        }

        if (!user) {
          const fromProfile = {
            firstName: profile.name?.givenName,
            lastName: profile.name?.familyName
          };
          const fallback = splitName(profile.displayName);

          const firstName = (fromProfile.firstName || fallback.firstName || 'User').trim();
          const lastName = (fromProfile.lastName || fallback.lastName || 'User').trim();

          const emailLocal = email.split('@')[0];
          const username = await buildUniqueUsername(emailLocal);

          user = await User.create({
            username,
            email,
            role: 'patient',
            firstName,
            lastName,
            authProvider: 'google',
            googleId
          });

          await Patient.create({
            userId: user._id,
            name: `${firstName} ${lastName}`.trim()
          });
        } else {
          if (!user.googleId) {
            user.googleId = googleId;
          }
          if (!user.authProvider) {
            user.authProvider = 'local';
          }
          await user.save();

          if (user.role === 'patient') {
            const existingPatient = await Patient.findOne({ userId: user._id }).lean();
            if (!existingPatient) {
              await Patient.create({ userId: user._id, name: `${user.firstName} ${user.lastName}`.trim() });
            }
          }
        }

        return done(null, user);
      } catch (error) {
        return done(error);
      }
      }
    )
  );
} else {
  // Avoid crashing the server if Google OAuth isn't configured.
  console.warn('Google OAuth disabled: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET');
}

passport.serializeUser((user, done) => {
  done(null, user._id.toString());
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error);
  }
});

module.exports = passport;
