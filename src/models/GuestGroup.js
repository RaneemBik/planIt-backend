const mongoose = require('mongoose');

const guestGroupSchema = new mongoose.Schema({
  eventId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  name:      { type: String, required: true, trim: true },
  color:     { type: String, default: '#C9A24A' },
  category:  { type: String, enum: ['Family','Friends','Coworkers','VIP','Bride Side','Groom Side','Custom'], default: 'Custom' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('GuestGroup', guestGroupSchema);
