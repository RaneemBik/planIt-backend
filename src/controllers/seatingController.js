const EventTable = require('../models/EventTable');
const Guest      = require('../models/Guest');
const GuestGroup = require('../models/GuestGroup');
const Event      = require('../models/Event');

const verifyOwnership = async (eventId, userId) => Event.findOne({ _id: eventId, userId });

// GET /api/seating/:eventId
exports.getTables = async (req, res) => {
  try {
    const event = await verifyOwnership(req.params.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const tables = await EventTable.find({ eventId: req.params.eventId }).sort({ createdAt: 1 });
    res.json({ success: true, data: tables });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// POST /api/seating
exports.createTable = async (req, res) => {
  try {
    const { eventId, tableName, category, maxSeats } = req.body;
    const event = await verifyOwnership(eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const seats = Array.from({ length: maxSeats }, (_, i) => ({ seatNumber: i + 1, guestId: null, guestName: '' }));
    const table = await EventTable.create({ eventId, tableName, category: category || 'General', maxSeats, seats });
    res.status(201).json({ success: true, data: table });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// PUT /api/seating/:id
exports.updateTable = async (req, res) => {
  try {
    const table = await EventTable.findById(req.params.id);
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    const event = await verifyOwnership(table.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const { tableName, category, maxSeats } = req.body;
    if (tableName) table.tableName = tableName;
    if (category)  table.category  = category;
    // Handle seat resize
    if (maxSeats && Number(maxSeats) !== table.maxSeats) {
      const newCount = Number(maxSeats);
      // Keep existing seats that still fit, clear overflow
      const existingSeats = table.seats.slice(0, newCount);
      // If growing, add empty seats
      while (existingSeats.length < newCount) {
        existingSeats.push({ seatNumber: existingSeats.length + 1, guestId: null, guestName: '' });
      }
      // If shrinking, unassign guests whose seats were removed
      if (newCount < table.maxSeats) {
        const removedSeats = table.seats.slice(newCount);
        const removedGuestIds = removedSeats.filter(s => s.guestId).map(s => s.guestId);
        if (removedGuestIds.length > 0) {
          await Guest.updateMany({ _id: { $in: removedGuestIds } }, { $set: { tableId: null, seatNumber: null } });
        }
      }
      // Re-number seats
      table.seats = existingSeats.map((s, i) => ({ ...s, seatNumber: i + 1 }));
      table.maxSeats = newCount;
    }
    await table.save();
    res.json({ success: true, data: table });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// DELETE /api/seating/:id
exports.deleteTable = async (req, res) => {
  try {
    const table = await EventTable.findById(req.params.id);
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    const event = await verifyOwnership(table.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const assignedGuestIds = table.seats.filter(s => s.guestId).map(s => s.guestId);
    if (assignedGuestIds.length > 0) {
      await Guest.updateMany({ _id: { $in: assignedGuestIds } }, { $set: { tableId: null, seatNumber: null } });
    }
    await table.deleteOne();
    res.json({ success: true, message: 'Table deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// POST /api/seating/:tableId/assign
exports.assignSeat = async (req, res) => {
  try {
    const { guestId, seatNumber } = req.body;
    const table = await EventTable.findById(req.params.tableId);
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    const event = await verifyOwnership(table.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const guest = await Guest.findOne({ _id: guestId, eventId: table.eventId });
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });

    // Remove from any previous seat across all tables
    await EventTable.updateMany(
      { eventId: table.eventId },
      { $set: { 'seats.$[el].guestId': null, 'seats.$[el].guestName': '' } },
      { arrayFilters: [{ 'el.guestId': guest._id }] }
    );

    const seatIdx = table.seats.findIndex(s => s.seatNumber === Number(seatNumber));
    if (seatIdx === -1) return res.status(400).json({ success: false, message: 'Seat not found' });

    // Re-fetch table after update
    const freshTable = await EventTable.findById(req.params.tableId);
    if (freshTable.seats[seatIdx].guestId) return res.status(400).json({ success: false, message: 'Seat already occupied' });

    freshTable.seats[seatIdx].guestId   = guest._id;
    freshTable.seats[seatIdx].guestName = guest.name;
    await freshTable.save();

    await Guest.findByIdAndUpdate(guest._id, { $set: { tableId: freshTable._id, seatNumber: Number(seatNumber) } });
    res.json({ success: true, data: freshTable });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// DELETE /api/seating/:tableId/unassign/:guestId
exports.unassignSeat = async (req, res) => {
  try {
    const table = await EventTable.findById(req.params.tableId);
    if (!table) return res.status(404).json({ success: false, message: 'Table not found' });
    const event = await verifyOwnership(table.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    await EventTable.findByIdAndUpdate(
      req.params.tableId,
      { $set: { 'seats.$[el].guestId': null, 'seats.$[el].guestName': '' } },
      { arrayFilters: [{ 'el.guestId': req.params.guestId }] }
    );
    await Guest.findByIdAndUpdate(req.params.guestId, { $set: { tableId: null, seatNumber: null } });
    const updated = await EventTable.findById(req.params.tableId);
    res.json({ success: true, data: updated });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// POST /api/seating/:eventId/auto-assign
exports.autoAssign = async (req, res) => {
  try {
    const event = await verifyOwnership(req.params.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    let tables = await EventTable.find({ eventId: req.params.eventId });
    const guests = await Guest.find({ eventId: req.params.eventId }).populate('groupId');
    const groups = await GuestGroup.find({ eventId: req.params.eventId });

    if (tables.length === 0) return res.status(400).json({ success: false, message: 'No tables created yet' });

    // Clear all assignments
    for (const t of tables) {
      t.seats = Array.from({ length: t.maxSeats }, (_, i) => ({ seatNumber: i + 1, guestId: null, guestName: '' }));
    }
    await Guest.updateMany({ eventId: req.params.eventId }, { $set: { tableId: null, seatNumber: null } });

    // Priority order: VIP/Family first, then by maxSeats desc
    const priorityCats = ['VIP', 'Family', 'Bride Side', 'Groom Side'];
    const sortedTables = [
      ...tables.filter(t => priorityCats.includes(t.category)).sort((a, b) => b.maxSeats - a.maxSeats),
      ...tables.filter(t => !priorityCats.includes(t.category)).sort((a, b) => b.maxSeats - a.maxSeats),
    ];

    // Group priority map
    const groupPriorityMap = { 'VIP':0, 'Family':1, 'Bride Side':2, 'Groom Side':3, 'Friends':4, 'Coworkers':5, 'Custom':6 };
    const grouped = {};
    const ungrouped = [];

    for (const g of guests) {
      if (g.groupId) {
        const key = g.groupId._id ? g.groupId._id.toString() : g.groupId.toString();
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(g);
      } else {
        ungrouped.push(g);
      }
    }

    const groupEntries = Object.entries(grouped).map(([gid, gs]) => {
      const grp = groups.find(g => g._id.toString() === gid);
      const priority = grp ? (groupPriorityMap[grp.category] !== undefined ? groupPriorityMap[grp.category] : 6) : 6;
      return { gid, gs, priority };
    }).sort((a, b) => a.priority - b.priority || b.gs.length - a.gs.length);

    let tableIdx = 0;
    let seatIdx  = 0;
    const guestUpdates = [];

    const placeGuest = (guest) => {
      while (tableIdx < sortedTables.length) {
        const tbl = sortedTables[tableIdx];
        if (seatIdx < tbl.seats.length) {
          tbl.seats[seatIdx].guestId   = guest._id;
          tbl.seats[seatIdx].guestName = guest.name;
          guestUpdates.push({ id: guest._id, tableId: tbl._id, seatNumber: tbl.seats[seatIdx].seatNumber });
          seatIdx++;
          return true;
        }
        tableIdx++;
        seatIdx = 0;
      }
      return false;
    };

    for (const { gs } of groupEntries) for (const g of gs) placeGuest(g);
    for (const g of ungrouped) placeGuest(g);

    // Save all tables
    for (const tbl of sortedTables) await tbl.save();

    // Update guests in bulk
    for (const upd of guestUpdates) {
      await Guest.findByIdAndUpdate(upd.id, { $set: { tableId: upd.tableId, seatNumber: upd.seatNumber } });
    }

    const updatedTables = await EventTable.find({ eventId: req.params.eventId }).sort({ createdAt: 1 });
    res.json({ success: true, data: updatedTables, assigned: guestUpdates.length, unassigned: guests.length - guestUpdates.length });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// POST /api/seating/:eventId/reset
exports.resetSeating = async (req, res) => {
  try {
    const event = await verifyOwnership(req.params.eventId, req.user.id);
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const tables = await EventTable.find({ eventId: req.params.eventId });
    for (const t of tables) {
      t.seats = Array.from({ length: t.maxSeats }, (_, i) => ({ seatNumber: i + 1, guestId: null, guestName: '' }));
      await t.save();
    }
    await Guest.updateMany({ eventId: req.params.eventId }, { $set: { tableId: null, seatNumber: null } });
    res.json({ success: true, message: 'Seating reset' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
