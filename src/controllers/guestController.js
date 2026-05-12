const Guest = require('../models/Guest');
const Event = require('../models/Event');
const fs    = require('fs');
const csv   = require('csv-parser');
const { normalizePhone } = require('../utils/phoneUtils');

// POST /api/guests
exports.addGuest = async (req, res) => {
  try {
    const { eventId, name, phone, email, groupId } = req.body;
    const event = await Event.findOne({ _id: eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    const guest = await Guest.create({ eventId, name, phone: normalizePhone(phone || ''), email: email || '', groupId: groupId || null });
    res.status(201).json({ success: true, data: guest });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/guests/bulk
exports.addBulkGuests = async (req, res) => {
  try {
    const { eventId, guests, groupId } = req.body;
    const event = await Event.findOne({ _id: eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    const docs = guests.map(g => ({
      eventId, name: g.name || 'Guest',
      phone: normalizePhone(g.phone || ''), email: g.email || '',
      status: 'pending', groupId: groupId || null,
    }));
    const created = await Guest.insertMany(docs);
    res.status(201).json({ success: true, data: created, count: created.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/guests/import-csv
exports.importCSV = async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No CSV file uploaded' });
  const { eventId, groupId } = req.body;
  const event = await Event.findOne({ _id: eventId, userId: req.user.id });
  if (!event) { fs.unlinkSync(req.file.path); return res.status(404).json({ success: false, message: 'Event not found' }); }
  const guests = []; const errors = [];
  fs.createReadStream(req.file.path).pipe(csv())
    .on('data', (row) => {
      const name  = row.Name || row.name || row.NAME || '';
      const phone = row.Phone || row.phone || row['Phone 1 - Value'] || '';
      const email = row.Email || row.email || row.EMAIL || '';
      if (name.trim()) guests.push({ eventId, name: name.trim(), phone: normalizePhone(phone), email: email.trim().toLowerCase(), status: 'pending', groupId: groupId || null });
      else errors.push(`Skipped: ${JSON.stringify(row)}`);
    })
    .on('end', async () => {
      try {
        fs.unlinkSync(req.file.path);
        if (guests.length === 0) return res.status(400).json({ success: false, message: 'No valid guests', errors });
        const created = await Guest.insertMany(guests);
        res.status(201).json({ success: true, data: created, count: created.length, errors });
      } catch (err) { res.status(500).json({ success: false, message: err.message }); }
    })
    .on('error', (err) => { fs.unlinkSync(req.file.path); res.status(500).json({ success: false, message: err.message }); });
};

// GET /api/guests/:eventId
exports.getGuests = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    const filter = { eventId: req.params.eventId };
    if (req.query.groupId) filter.groupId = req.query.groupId === 'none' ? null : req.query.groupId;
    const guests = await Guest.find(filter).populate('groupId').sort({ createdAt: -1 });
    res.json({ success: true, data: guests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/guests/:id
exports.deleteGuest = async (req, res) => {
  try {
    const guest = await Guest.findById(req.params.id);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    const event = await Event.findOne({ _id: guest.eventId, userId: req.user.id });
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    // Remove from any seating
    const EventTable = require('../models/EventTable');
    await EventTable.updateMany(
      { eventId: guest.eventId },
      { $set: { 'seats.$[el].guestId': null, 'seats.$[el].guestName': '' } },
      { arrayFilters: [{ 'el.guestId': guest._id }] }
    );
    await guest.deleteOne();
    res.json({ success: true, message: 'Guest removed' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/guests/:eventId/whatsapp/:guestId
exports.getWhatsAppLink = async (req, res) => {
  try {
    const guest = await Guest.findById(req.params.guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    const event = await Event.findOne({ _id: guest.eventId, userId: req.user.id });
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const rsvpUrl  = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/rsvp/${guest._id}`;
    const eventDate = new Date(event.date).toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
    const message  = `Hi ${guest.name}, you're invited to *${event.title}* on ${eventDate} at ${event.location}.\n\nPlease confirm your attendance: ${rsvpUrl}`;
    const phone    = guest.phone.replace(/\D/g, '');
    const waLink   = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
    res.json({ success: true, data: { link: waLink, message, rsvpUrl } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
