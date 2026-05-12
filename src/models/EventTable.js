const mongoose = require('mongoose');

const seatSchema = new mongoose.Schema({
  seatNumber: { type: Number, required: true },
  guestId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Guest', default: null },
  guestName:  { type: String, default: '' },
}, { _id: true });

const eventTableSchema = new mongoose.Schema({
  eventId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  tableName: { type: String, required: true, trim: true },
  category:  { type: String, enum: ['VIP','Family','Friends','Bride Side','Groom Side','General'], default: 'General' },
  maxSeats:  { type: Number, required: true, min: 1, max: 30 },
  seats:     [seatSchema],
  posX:      { type: Number, default: 0 },
  posY:      { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('EventTable', eventTableSchema);
