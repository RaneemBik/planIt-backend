const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const guestSchema = new mongoose.Schema({
  eventId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  groupId:    { type: mongoose.Schema.Types.ObjectId, ref: 'GuestGroup', default: null },
  name:       { type: String, required: true, trim: true },
  phone:      { type: String, default: '', trim: true },
  email:      { type: String, default: '', lowercase: true, trim: true },
  status:     { type: String, enum: ['pending','accepted','rejected'], default: 'pending' },
  checkedIn:  { type: Boolean, default: false },
  checkedInAt:{ type: Date, default: null },
  rsvpToken:  { type: String, unique: true, sparse: true },
  tableId:    { type: mongoose.Schema.Types.ObjectId, ref: 'EventTable', default: null },
  seatNumber: { type: Number, default: null },
  createdAt:  { type: Date, default: Date.now },
});

guestSchema.pre('save', function(next) {
  if (!this.rsvpToken) this.rsvpToken = uuidv4();
  next();
});

guestSchema.pre('insertMany', function(next, docs) {
  docs.forEach(d => { if (!d.rsvpToken) d.rsvpToken = uuidv4(); });
  next();
});

module.exports = mongoose.model('Guest', guestSchema);
