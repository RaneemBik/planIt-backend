const User = require('../models/User');
const { AI_FREE_CREDITS } = require('../models/User');
const jwt  = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { sendVerificationCode, safeSend } = require('../services/emailService');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

const buildUserPayload = (user) => {
  const creditsUsed = user.aiCreditsUsed || 0;
  const isPrem = user.isPremium || false;
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    isPremium: isPrem,
    aiCreditsUsed: creditsUsed,
    aiCreditsRemaining: isPrem ? null : Math.max(0, AI_FREE_CREDITS - creditsUsed),
    aiLimitReached: !isPrem && creditsUsed >= AI_FREE_CREDITS,
    emailVerified: user.emailVerified || false,
    premiumPlan: user.premiumPlan || '',
    premiumSince: user.premiumSince || null,
    premiumEnds: user.premiumEnds || null,
    subscriptionCancelled: user.subscriptionCancelled || false,
  };
};

const generate6DigitCode = () => Math.floor(100000 + Math.random() * 900000).toString();

const getGoogleClient = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error('GOOGLE_CLIENT_ID is not set in .env');
  return new OAuth2Client(clientId);
};
const getGoogleRedirectUri = () => {
  const base = process.env.BACKEND_URL || 'http://localhost:5000';
  return `${base}/api/auth/google/callback`;
};
const getFrontendRedirect = () => process.env.FRONTEND_URL || 'http://localhost:5173';

// POST /api/auth/send-verify-code — send/resend verification code
exports.sendVerifyCode = async (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    // Check if already registered
    const existing = await User.findOne({ email });
    if (existing && existing.emailVerified)
      return res.status(400).json({ success: false, message: 'Email already registered' });

    const code = generate6DigitCode();
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 min

    // Store pending verification (upsert-style in a temp way — store on user if exists, else in memory)
    // We store it on the user record (create unverified user) or update expiry
    if (existing) {
      existing.emailVerifyCode = code;
      existing.emailVerifyExpiry = expiry;
      await existing.save({ validateBeforeSave: false });
    }
    // If not existing yet, we just return the code so FE can hold email/code until verified
    // (We create the user on verify step)

    await safeSend(sendVerificationCode, email, name || 'there', code);

    res.json({ success: true, message: 'Verification code sent to your email' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, password, verifyCode } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ success: false, message: 'Please provide name, email and password' });

    const existing = await User.findOne({ email });
    if (existing && existing.emailVerified)
      return res.status(400).json({ success: false, message: 'Email already registered' });

    // If verifyCode is provided, validate it
    if (verifyCode) {
      if (existing) {
        if (!existing.emailVerifyCode || existing.emailVerifyCode !== verifyCode)
          return res.status(400).json({ success: false, message: 'Invalid verification code' });
        if (existing.emailVerifyExpiry && new Date() > existing.emailVerifyExpiry)
          return res.status(400).json({ success: false, message: 'Verification code expired. Please request a new one.' });
        // Mark verified and set password
        existing.name = name;
        existing.password = password;
        existing.emailVerified = true;
        existing.emailVerifyCode = null;
        existing.emailVerifyExpiry = null;
        await existing.save();
        const token = generateToken(existing._id);
        return res.status(201).json({ success: true, token, user: buildUserPayload(existing) });
      }
      // No existing user with this code — invalid
      return res.status(400).json({ success: false, message: 'Invalid verification code. Please request a new one.' });
    }

    // No code provided — initiate verification flow
    // Generate code, save pending user
    const code = generate6DigitCode();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    let user;
    if (existing) {
      existing.name = name;
      existing.password = password;
      existing.emailVerifyCode = code;
      existing.emailVerifyExpiry = expiry;
      await existing.save({ validateBeforeSave: false });
      user = existing;
    } else {
      // Create unverified user
      user = new User({ name, email, password, emailVerified: false, emailVerifyCode: code, emailVerifyExpiry: expiry });
      await user.save();
    }

    await safeSend(sendVerificationCode, email, name, code);
    return res.status(200).json({ success: false, requiresVerification: true, message: 'Verification code sent to your email' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    const token = generateToken(user._id);
    res.json({ success: true, token, user: buildUserPayload(user) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    res.json({ success: true, user: buildUserPayload(user) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/auth/google
exports.googleStart = (_req, res) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = getGoogleRedirectUri();
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('prompt', 'select_account');
    res.redirect(url.toString());
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/auth/google/callback
exports.googleCallback = async (req, res) => {
  try {
    const code = req.query.code;
    if (!code) return res.status(400).json({ success: false, message: 'Missing code' });
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientSecret) throw new Error('GOOGLE_CLIENT_SECRET is not set in .env');
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: String(code), client_id: clientId, client_secret: clientSecret, redirect_uri: getGoogleRedirectUri(), grant_type: 'authorization_code' }).toString(),
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok) return res.status(400).json({ success: false, message: tokenJson.error_description || 'Google token exchange failed' });
    const client = getGoogleClient();
    const ticket = await client.verifyIdToken({ idToken: tokenJson.id_token, audience: clientId });
    const payload = ticket.getPayload();
    const email = payload?.email; const name = payload?.name || 'PlanIt User'; const googleId = payload?.sub;
    if (!email) return res.status(400).json({ success: false, message: 'Google account email is missing' });
    let user = await User.findOne({ email });
    if (!user) { user = await User.create({ name, email, googleId, provider: 'google', emailVerified: true }); }
    else if (!user.googleId) { user.googleId = googleId; user.provider = user.provider || 'google'; user.emailVerified = true; await user.save(); }
    const token = generateToken(user._id);
    const redirect = new URL(`${getFrontendRedirect()}/oauth/google`);
    redirect.searchParams.set('token', token);
    redirect.searchParams.set('user', JSON.stringify(buildUserPayload(user)));
    res.redirect(redirect.toString());
  } catch (err) {
    const redirect = new URL(`${getFrontendRedirect()}/oauth/google`);
    redirect.searchParams.set('error', err.message || 'Google login failed');
    res.redirect(redirect.toString());
  }
};

// POST /api/auth/forgot-password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Please provide an email address' });
    const user = await User.findOne({ email });
    const response = {
      success: true,
      message: 'If an account exists for that email, a reset link has been sent.',
    };
    if (user) {
      const resetToken = jwt.sign({ id: user._id, purpose: 'reset' }, process.env.JWT_SECRET, { expiresIn: '1h' });
      if (process.env.NODE_ENV !== 'production') {
        response.resetToken = resetToken;
        response.resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;
      }
    }
    res.json(response);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/auth/reset-password
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ success: false, message: 'Token and new password are required' });
    if (password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    let decoded;
    try { decoded = jwt.verify(token, process.env.JWT_SECRET); } catch { return res.status(400).json({ success: false, message: 'Reset link is invalid or has expired' }); }
    if (decoded.purpose !== 'reset') return res.status(400).json({ success: false, message: 'Invalid reset token' });
    const user = await User.findById(decoded.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    user.password = password;
    await user.save();
    const newToken = generateToken(user._id);
    res.json({ success: true, message: 'Password reset successfully', token: newToken, user: { _id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/auth/change-password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ success: false, message: 'Both current and new password are required' });
    if (newPassword.length < 6) return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    const user = await User.findById(req.user.id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/auth/profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, email, country, city } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (name)    user.name    = name.trim();
    if (email)   user.email   = email.trim().toLowerCase();
    if (country !== undefined) user.country = country;
    if (city    !== undefined) user.city    = city;
    await user.save();
    const updated = { _id: user._id, name: user.name, email: user.email, country: user.country, city: user.city };
    res.json({ success: true, data: updated, user: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
