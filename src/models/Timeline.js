const mongoose = require('mongoose');

const timelineItemSchema = new mongoose.Schema({
  eventId:     { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  title:       { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  startTime:   { type: String, required: true },  // "HH:MM" format
  endTime:     { type: String, required: true },
  category:    { type: String, enum: ['Ceremony','Reception','Dining','Entertainment','Photography','Logistics','Other'], default: 'Other' },
  notes:       { type: String, default: '' },
  color:       { type: String, default: '#C9A24A' },
  order:       { type: Number, default: 0 },
  createdAt:   { type: Date, default: Date.now },
});

module.exports = mongoose.model('Timeline', timelineItemSchema);
