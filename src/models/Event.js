const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:     { type: String, required: [true, 'Title is required'], trim: true },
  type:      { type: String, enum: ['wedding', 'birthday', 'party', 'meeting'], required: true },
  date:      { type: Date, required: [true, 'Date is required'] },
  location:  { type: String, required: [true, 'Location is required'], trim: true },
  budget:    { type: Number, required: [true, 'Budget is required'], min: 0 },
  guestCount:{ type: Number, default: 0 },
  status:    { type: String, enum: ['upcoming', 'completed', 'cancelled'], default: 'upcoming' },
  description: { type: String, default: '' },
  // Cached AI analysis — stored after each paid AI call, served for free on subsequent reads
  aiCache: {
    data:      { type: mongoose.Schema.Types.Mixed, default: null },
    updatedAt: { type: Date, default: null },
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Event', eventSchema);
