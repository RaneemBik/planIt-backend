const GuestGroup = require('../models/GuestGroup');
const Guest      = require('../models/Guest');
const Event      = require('../models/Event');

const verifyEventOwnership = async (eventId, userId) => {
  const event = await Event.findOne({ _id: eventId, userId });
  return event;
};

// GET /api/groups/:eventId
exports.getGroups = async (req, res) => {
  try {
    const event = await verifyEventOwnership(req.params.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    const groups = await GuestGroup.find({ eventId: req.params.eventId }).sort({ createdAt: 1 });

    // Attach guest counts + RSVP stats per group
    const enriched = await Promise.all(groups.map(async g => {
      const guests = await Guest.find({ groupId: g._id });
      const accepted = guests.filter(x => x.status === 'accepted').length;
      const pending  = guests.filter(x => x.status === 'pending').length;
      const rejected = guests.filter(x => x.status === 'rejected').length;
      return {
        ...g.toObject(),
        guestCount: guests.length,
        rsvp: { accepted, pending, rejected },
      };
    }));

    res.json({ success: true, data: enriched });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/groups
exports.createGroup = async (req, res) => {
  try {
    const { eventId, name, color, category } = req.body;
    const event = await verifyEventOwnership(eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    const group = await GuestGroup.create({ eventId, name, color: color || '#C9A24A', category: category || 'Custom' });
    res.status(201).json({ success: true, data: { ...group.toObject(), guestCount: 0, rsvp: { accepted:0, pending:0, rejected:0 } } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/groups/:id
exports.updateGroup = async (req, res) => {
  try {
    const group = await GuestGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
    const event = await verifyEventOwnership(group.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    const { name, color, category } = req.body;
    if (name)     group.name     = name;
    if (color)    group.color    = color;
    if (category) group.category = category;
    await group.save();

    const guests  = await Guest.find({ groupId: group._id });
    const accepted = guests.filter(x => x.status === 'accepted').length;
    const pending  = guests.filter(x => x.status === 'pending').length;
    const rejected = guests.filter(x => x.status === 'rejected').length;

    res.json({ success: true, data: { ...group.toObject(), guestCount: guests.length, rsvp: { accepted, pending, rejected } } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/groups/:id
exports.deleteGroup = async (req, res) => {
  try {
    const group = await GuestGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
    const event = await verifyEventOwnership(group.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    // Unlink guests from group
    await Guest.updateMany({ groupId: group._id }, { $set: { groupId: null } });
    await group.deleteOne();
    res.json({ success: true, message: 'Group deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/groups/:id/assign  – assign a guest to a group
exports.assignGuest = async (req, res) => {
  try {
    const group = await GuestGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
    const event = await verifyEventOwnership(group.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    const { guestId } = req.body;
    const guest = await Guest.findOneAndUpdate(
      { _id: guestId, eventId: group.eventId },
      { $set: { groupId: group._id } },
      { new: true }
    );
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    res.json({ success: true, data: guest });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/groups/:id/assign/:guestId – remove guest from group
exports.unassignGuest = async (req, res) => {
  try {
    const group = await GuestGroup.findById(req.params.id);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });
    const event = await verifyEventOwnership(group.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    await Guest.findByIdAndUpdate(req.params.guestId, { $set: { groupId: null } });
    res.json({ success: true, message: 'Guest removed from group' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
