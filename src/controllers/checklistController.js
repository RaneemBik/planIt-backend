const Checklist = require('../models/Checklist');
const Event     = require('../models/Event');

const verifyEventOwnership = async (eventId, userId) => {
  const event = await Event.findOne({ _id: eventId, userId });
  return !!event;
};

// GET /api/checklist/:eventId
exports.getChecklist = async (req, res) => {
  try {
    const owned = await verifyEventOwnership(req.params.eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    const items = await Checklist.find({ eventId: req.params.eventId }).sort({ createdAt: 1 });
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/checklist
exports.addTask = async (req, res) => {
  try {
    const { eventId, task } = req.body;
    const owned = await verifyEventOwnership(eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    const item = await Checklist.create({ eventId, task, status: 'pending' });
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/checklist/:id
exports.updateTask = async (req, res) => {
  try {
    const item = await Checklist.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Task not found' });

    const owned = await verifyEventOwnership(item.eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    const { status, task } = req.body;
    if (status) item.status = status;
    if (task)   item.task   = task;
    await item.save();

    res.json({ success: true, data: item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/checklist/:id
exports.deleteTask = async (req, res) => {
  try {
    const item = await Checklist.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Task not found' });

    const owned = await verifyEventOwnership(item.eventId, req.user.id);
    if (!owned) return res.status(403).json({ success: false, message: 'Not authorized' });

    await item.deleteOne();
    res.json({ success: true, message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
