const Guest = require('../models/Guest');
const Event = require('../models/Event');
const QRCode = require('qrcode');

// GET /api/rsvp/:guestId  — public
exports.getRsvpInfo = async (req, res) => {
  try {
    const guest = await Guest.findById(req.params.guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Invitation not found' });
    const event = await Event.findById(guest.eventId).select('-userId');
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    // QR encodes the guest's unique rsvpToken — this is what the organizer scans on event day
    // The token is short and machine-readable; organizer's check-in page decodes it
    const qrDataUrl = await QRCode.toDataURL(guest.rsvpToken, {
      width: 300,
      margin: 2,
      color: { dark: '#1a2744', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    });

    // Look up table info if accepted
    let tableInfo = null;
    if (guest.status === 'accepted') {
      try {
        const EventTable = require('../models/EventTable');
        const tables = await EventTable.find({ eventId: guest.eventId });
        for (const tbl of tables) {
          const seat = tbl.seats.find(s => s.guestId && s.guestId.toString() === guest._id.toString());
          if (seat) {
            const tablemates = tbl.seats
              .filter(s => s.guestId && s.guestId.toString() !== guest._id.toString() && s.guestName)
              .map(s => s.guestName).slice(0, 3);
            tableInfo = { tableName: tbl.tableName, seatNumber: seat.seatNumber, tablemates };
            break;
          }
        }
      } catch {}
    }

    res.json({
      success: true,
      data: {
        guest: {
          _id: guest._id,
          name: guest.name,
          status: guest.status,
          checkedIn: guest.checkedIn,
          rsvpToken: guest.rsvpToken,
        },
        event: {
          title: event.title,
          date: event.date,
          location: event.location,
          type: event.type,
          description: event.description,
        },
        qrCode: qrDataUrl,
        tableInfo,
        rsvpUrl: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/rsvp/${guest._id}`,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/rsvp/:guestId  — public
exports.submitRsvp = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['accepted','rejected','pending'].includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status' });
    const guest = await Guest.findByIdAndUpdate(req.params.guestId, { status }, { new: true });
    if (!guest) return res.status(404).json({ success: false, message: 'Invitation not found' });

    // Fire notification to event owner
    try {
      const event = await Event.findById(guest.eventId);
      if (event) {
        const { createNotification } = require('./notificationController');
        await createNotification({
          userId: event.userId,
          type: 'rsvp',
          title: status === 'accepted' ? 'Guest Confirmed' : status === 'rejected' ? 'Guest Declined' : 'RSVP Update',
          message: status === 'accepted'
            ? `${guest.name} has confirmed their attendance to ${event.title}.`
            : status === 'rejected'
            ? `${guest.name} has declined the invitation to ${event.title}.`
            : `${guest.name} updated their RSVP for ${event.title}.`,
          eventId: event._id,
          guestId: guest._id,
          link: `/events/${event._id}`,
        });
      }
    } catch {}

    // If accepted, generate QR and look up table info
    let qrCode = null;
    let tableInfo = null;
    if (status === 'accepted') {
      try {
        qrCode = await QRCode.toDataURL(guest.rsvpToken, {
          width: 300, margin: 2,
          color: { dark: '#1a2744', light: '#FFFFFF' },
          errorCorrectionLevel: 'M',
        });
        // Look up seating info
        const EventTable = require('../models/EventTable');
        const tables = await EventTable.find({ eventId: guest.eventId });
        for (const tbl of tables) {
          const seat = tbl.seats.find(s => s.guestId && s.guestId.toString() === guest._id.toString());
          if (seat) {
            const tablemates = tbl.seats
              .filter(s => s.guestId && s.guestId.toString() !== guest._id.toString() && s.guestName)
              .map(s => s.guestName).slice(0, 3);
            tableInfo = { tableName: tbl.tableName, seatNumber: seat.seatNumber, tablemates };
            break;
          }
        }
      } catch {}
    }

    res.json({ success: true, message: `RSVP ${status} successfully`, data: { _id: guest._id, name: guest.name, status: guest.status, qrCode, tableInfo } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/rsvp/checkin/:guestId  — protected (event owner)
exports.checkIn = async (req, res) => {
  try {
    const guest = await Guest.findById(req.params.guestId).populate('eventId');
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    // Verify ownership
    if (guest.eventId.userId.toString() !== req.user.id.toString())
      return res.status(403).json({ success: false, message: 'Not authorized' });
    if (guest.checkedIn)
      return res.status(400).json({ success: false, message: 'Guest already checked in', alreadyCheckedIn: true, guest: { _id: guest._id, name: guest.name, checkedInAt: guest.checkedInAt } });
    guest.checkedIn   = true;
    guest.checkedInAt = new Date();
    guest.status      = 'accepted'; // auto-accept on check-in
    await guest.save();
    res.json({ success: true, message: `${guest.name} checked in successfully!`, data: guest });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/rsvp/checkin-token/:token  — check in via QR token (protected)
exports.checkInByToken = async (req, res) => {
  try {
    const guest = await Guest.findOne({ rsvpToken: req.params.token }).populate('eventId');
    if (!guest) return res.status(404).json({ success: false, message: 'Invalid QR code — guest not found' });
    if (guest.eventId.userId.toString() !== req.user.id.toString())
      return res.status(403).json({ success: false, message: 'Not authorized' });
    if (guest.checkedIn)
      return res.status(400).json({ success: false, message: 'Guest already checked in', alreadyCheckedIn: true, guest: { _id: guest._id, name: guest.name, checkedInAt: guest.checkedInAt, status: guest.status } });
    guest.checkedIn   = true;
    guest.checkedInAt = new Date();
    guest.status      = 'accepted';
    await guest.save();

    // Notify event owner
    try {
      const { createNotification } = require('./notificationController');
      await createNotification({
        userId: guest.eventId.userId,
        type: 'checkin',
        title: 'Guest Checked In',
        message: `${guest.name} has been checked in at ${guest.eventId.title}.`,
        eventId: guest.eventId._id,
        guestId: guest._id,
        link: `/checkin/${guest.eventId._id}`,
      });
    } catch {}

    res.json({ success: true, message: `${guest.name} checked in!`, data: guest });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/rsvp/event/:eventId/checkin-stats  — protected
exports.getCheckinStats = async (req, res) => {
  try {
    const Event = require('../models/Event');
    const event = await Event.findOne({ _id: req.params.eventId, userId: req.user.id });
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const guests = await Guest.find({ eventId: req.params.eventId });
    const stats = {
      total:     guests.length,
      accepted:  guests.filter(g => g.status === 'accepted').length,
      pending:   guests.filter(g => g.status === 'pending').length,
      rejected:  guests.filter(g => g.status === 'rejected').length,
      checkedIn: guests.filter(g => g.checkedIn).length,
      absent:    guests.filter(g => g.status === 'accepted' && !g.checkedIn).length,
    };
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/rsvp/qr/:guestId  — get QR code for a specific guest (protected)
exports.getGuestQR = async (req, res) => {
  try {
    const guest = await Guest.findById(req.params.guestId);
    if (!guest) return res.status(404).json({ success: false, message: 'Guest not found' });
    const Event = require('../models/Event');
    const event = await Event.findOne({ _id: guest.eventId, userId: req.user.id });
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });
    const checkinUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/checkin/${guest.rsvpToken}`;
    const qrDataUrl  = await QRCode.toDataURL(checkinUrl, { width: 400, margin: 2 });
    res.json({ success: true, data: { qrCode: qrDataUrl, checkinUrl, guest: { _id: guest._id, name: guest.name, rsvpToken: guest.rsvpToken } } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
