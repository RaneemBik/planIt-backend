const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const AI_FREE_CREDITS = 15;

const userSchema = new mongoose.Schema({
  name:      { type: String, required: [true, 'Name is required'], trim: true },
  email:     { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true },
  password:  { type: String, required: function () { return this.provider !== 'google'; }, minlength: 6, select: false },
  googleId:  { type: String, default: null },
  provider:  { type: String, default: 'local' },
  role:      { type: String, enum: ['user', 'admin'], default: 'user' },
  country:   { type: String, default: '' },
  city:      { type: String, default: '' },
  isOrganizer: { type: Boolean, default: false },
  organizerProfile: {
    photo: { type: String, default: '' },
    linkedin: { type: String, default: '' },
    bio: { type: String, default: '' },
    eventsHosted: { type: Number, default: 0 },
  },
  // AI credit system
  isPremium:      { type: Boolean, default: false },
  aiCreditsUsed:  { type: Number, default: 0 },
  premiumPlan:    { type: String, default: '' }, // 'monthly' | 'yearly' | 'lifetime'
  premiumSince:   { type: Date },
  premiumEnds:    { type: Date }, // when current period ends
  subscriptionCancelled: { type: Boolean, default: false }, // cancelled but still active until premiumEnds

  // Email verification
  emailVerified:     { type: Boolean, default: false },
  emailVerifyCode:   { type: String, default: null },
  emailVerifyExpiry: { type: Date, default: null },

  createdAt: { type: Date, default: Date.now },
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  if (!this.password) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.virtual('aiCreditsRemaining').get(function () {
  if (this.isPremium) return null;
  return Math.max(0, AI_FREE_CREDITS - (this.aiCreditsUsed || 0));
});

userSchema.virtual('aiLimitReached').get(function () {
  if (this.isPremium) return false;
  return (this.aiCreditsUsed || 0) >= AI_FREE_CREDITS;
});

module.exports = mongoose.model('User', userSchema);
module.exports.AI_FREE_CREDITS = AI_FREE_CREDITS;
