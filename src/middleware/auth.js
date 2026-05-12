const jwt  = require('jsonwebtoken');
const User = require('../models/User');
const { AI_FREE_CREDITS } = require('../models/User');

exports.protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (!token)
      return res.status(401).json({ success: false, message: 'Not authorized — no token' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select('-password');
    if (!req.user)
      return res.status(401).json({ success: false, message: 'User no longer exists' });

    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Not authorized — invalid token' });
  }
};

exports.checkAiLimit = async (req, res, next) => {
  // Premium users always pass — unlimited AI usage regardless of plan
  if (req.user.isPremium) return next();

  const creditsUsed = req.user.aiCreditsUsed || 0;
  if (creditsUsed >= AI_FREE_CREDITS) {
    return res.status(403).json({
      success: false,
      message: 'AI limit reached. Please upgrade to Premium to continue using AI features.',
      aiLimitReached: true,
      aiCreditsUsed: creditsUsed,
      aiCreditsRemaining: 0,
    });
  }

  next();
};
