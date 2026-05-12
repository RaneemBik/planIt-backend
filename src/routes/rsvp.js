const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const { getRsvpInfo, submitRsvp, checkIn, checkInByToken, getCheckinStats, getGuestQR } = require('../controllers/rsvpController');

// Public
router.get('/:guestId',  getRsvpInfo);
router.post('/:guestId', submitRsvp);

// Protected
router.post('/checkin/:guestId',         protect, checkIn);
router.post('/checkin-token/:token',     protect, checkInByToken);
router.get('/event/:eventId/checkin-stats', protect, getCheckinStats);
router.get('/qr/:guestId',               protect, getGuestQR);

module.exports = router;
