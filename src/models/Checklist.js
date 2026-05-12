const mongoose = require('mongoose');

const checklistSchema = new mongoose.Schema({
  eventId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  task:      { type: String, required: [true, 'Task description is required'], trim: true },
  status:    { type: String, enum: ['pending', 'done'], default: 'pending' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Checklist', checklistSchema);
