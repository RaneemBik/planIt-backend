const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  eventId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  category:  { type: String, required: [true, 'Category is required'], trim: true },
  amount:    { type: Number, required: [true, 'Amount is required'], min: 0 },
  note:      { type: String, default: '', trim: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Expense', expenseSchema);
