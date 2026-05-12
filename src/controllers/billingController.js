const User = require('../models/User');
const { AI_FREE_CREDITS } = require('../models/User');
const { sendUpgradeConfirmation, sendCancellationConfirmation, safeSend } = require('../services/emailService');

// POST /api/billing/checkout
exports.checkout = async (req, res) => {
  try {
    const { plan, cardLast4 } = req.body;
    if (!['monthly', 'yearly', 'lifetime'].includes(plan))
      return res.status(400).json({ success: false, message: 'Invalid plan' });

    if (cardLast4 === '0002') return res.status(402).json({ success: false, message: 'Card declined. Please use a different card.' });
    if (cardLast4 === '0069') return res.status(402).json({ success: false, message: 'Insufficient funds.' });

    const now = new Date();
    const endDate = plan === 'yearly'
      ? new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)
      : plan === 'monthly'
        ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
        : null;

    const amount = plan === 'yearly' ? 100 : plan === 'monthly' ? 10 : 0;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        isPremium: true,
        premiumPlan: plan,
        premiumSince: now,
        premiumEnds: endDate,
        subscriptionCancelled: false,
      },
      { new: true }
    );

    // Send upgrade confirmation email (non-blocking)
    await safeSend(sendUpgradeConfirmation, user.email, user.name, plan, amount, now, endDate);

    const subscription = {
      plan,
      status: 'active',
      startDate: now.toISOString(),
      endDate: endDate ? endDate.toISOString() : null,
    };

    res.json({
      success: true,
      message: `Successfully upgraded to ${plan} plan`,
      user: {
        _id: user._id, name: user.name, email: user.email,
        isPremium: true,
        aiLimitReached: false,
        aiCreditsUsed: user.aiCreditsUsed || 0,
        aiCreditsRemaining: null,
        premiumPlan: plan,
        premiumSince: now.toISOString(),
        premiumEnds: endDate ? endDate.toISOString() : null,
        subscriptionCancelled: false,
        subscription,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/billing/cancel
exports.cancelSubscription = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (!user.isPremium || !user.premiumPlan || user.premiumPlan === 'lifetime')
      return res.status(400).json({ success: false, message: 'No cancellable subscription found' });
    if (user.subscriptionCancelled)
      return res.status(400).json({ success: false, message: 'Subscription already cancelled' });

    user.subscriptionCancelled = true;
    await user.save();

    // Send cancellation email
    const accessUntil = user.premiumEnds || new Date();
    await safeSend(sendCancellationConfirmation, user.email, user.name, user.premiumPlan, accessUntil);

    res.json({
      success: true,
      message: 'Subscription cancelled. You retain access until the end of your billing period.',
      premiumEnds: user.premiumEnds,
      subscriptionCancelled: true,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/billing/status
exports.getStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    // Auto-expire cancelled subscriptions
    if (user.isPremium && user.subscriptionCancelled && user.premiumEnds && new Date() > user.premiumEnds) {
      user.isPremium = false;
      user.premiumPlan = '';
      user.subscriptionCancelled = false;
      await user.save();
    }

    res.json({
      success: true,
      data: {
        isPremium: user.isPremium,
        plan: user.premiumPlan,
        since: user.premiumSince,
        premiumEnds: user.premiumEnds,
        subscriptionCancelled: user.subscriptionCancelled || false,
        aiLimitReached: !user.isPremium && (user.aiCreditsUsed || 0) >= AI_FREE_CREDITS,
        aiCreditsUsed: user.aiCreditsUsed || 0,
        aiCreditsRemaining: user.isPremium ? null : Math.max(0, AI_FREE_CREDITS - (user.aiCreditsUsed || 0)),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
