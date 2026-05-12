const Expense = require('../models/Expense');
const Event   = require('../models/Event');

const verifyEventOwnership = async (eventId, userId) => {
  const event = await Event.findOne({ _id: eventId, userId });
  return !!event;
};

// GET /api/expenses/:eventId
exports.getExpenses = async (req, res) => {
  try {
    const owned = await verifyEventOwnership(req.params.eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    const expenses = await Expense.find({ eventId: req.params.eventId }).sort({ createdAt: -1 });
    const total = expenses.reduce((s, e) => s + e.amount, 0);

    res.json({ success: true, data: expenses, total });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/expenses
exports.addExpense = async (req, res) => {
  try {
    const { eventId, category, amount, note } = req.body;
    const owned = await verifyEventOwnership(eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    const expense = await Expense.create({ eventId, category, amount: Number(amount), note: note || '' });
    res.status(201).json({ success: true, data: expense });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/expenses/:id
exports.deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ success: false, message: 'Expense not found' });

    const owned = await verifyEventOwnership(expense.eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    await expense.deleteOne();
    res.json({ success: true, message: 'Expense deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
