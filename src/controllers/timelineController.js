const Timeline = require('../models/Timeline');
const Event    = require('../models/Event');

const verify = async (eventId, userId) => Event.findOne({ _id: eventId, userId });

// GET /api/timeline/:eventId
exports.getTimeline = async (req, res) => {
  try {
    const event = await verify(req.params.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const items = await Timeline.find({ eventId: req.params.eventId }).sort({ order: 1, startTime: 1 });
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/timeline
exports.createItem = async (req, res) => {
  try {
    const { eventId, title, description, startTime, endTime, category, notes, color } = req.body;
    const event = await verify(eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    // Conflict detection
    const existing = await Timeline.find({ eventId });
    const conflicts = detectConflicts({ startTime, endTime }, existing);

    const maxOrder = existing.length > 0 ? Math.max(...existing.map(i => i.order)) : -1;
    const item = await Timeline.create({ eventId, title, description: description||'', startTime, endTime, category: category||'Other', notes: notes||'', color: color||'#C9A24A', order: maxOrder + 1 });
    res.status(201).json({ success: true, data: item, conflicts });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/timeline/:id
exports.updateItem = async (req, res) => {
  try {
    const item = await Timeline.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    const event = await verify(item.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    const { title, description, startTime, endTime, category, notes, color, order } = req.body;
    if (title)       item.title       = title;
    if (description !== undefined) item.description = description;
    if (startTime)   item.startTime   = startTime;
    if (endTime)     item.endTime     = endTime;
    if (category)    item.category    = category;
    if (notes !== undefined) item.notes = notes;
    if (color)       item.color       = color;
    if (order !== undefined) item.order = order;
    await item.save();

    const all = await Timeline.find({ eventId: item.eventId });
    const conflicts = detectConflicts({ startTime: item.startTime, endTime: item.endTime, _id: item._id.toString() }, all.filter(x => x._id.toString() !== item._id.toString()));
    res.json({ success: true, data: item, conflicts });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/timeline/:id
exports.deleteItem = async (req, res) => {
  try {
    const item = await Timeline.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    const event = await verify(item.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    await item.deleteOne();
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/timeline/:eventId/reorder
exports.reorderItems = async (req, res) => {
  try {
    const event = await verify(req.params.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const { orderedIds } = req.body; // array of ids in new order
    for (let i = 0; i < orderedIds.length; i++) {
      await Timeline.findByIdAndUpdate(orderedIds[i], { order: i });
    }
    const items = await Timeline.find({ eventId: req.params.eventId }).sort({ order: 1 });
    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

function timeToMin(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function detectConflicts(newItem, existing) {
  const ns = timeToMin(newItem.startTime);
  const ne = timeToMin(newItem.endTime);
  return existing
    .filter(item => {
      if (newItem._id && item._id.toString() === newItem._id) return false;
      const is = timeToMin(item.startTime);
      const ie = timeToMin(item.endTime);
      return ns < ie && ne > is;
    })
    .map(item => ({ id: item._id, title: item.title, startTime: item.startTime, endTime: item.endTime }));
}
