const express = require('express');
const router  = express.Router();
const {
  createEvent, getEvents, getEvent,
  updateEvent, deleteEvent, getEventStats,
} = require('../controllers/eventController');
const { protect } = require('../middleware/auth');

router.use(protect);   // all event routes require auth

router.route('/')
  .get(getEvents)
  .post(createEvent);

router.route('/:id')
  .get(getEvent)
  .put(updateEvent)
  .delete(deleteEvent);

router.get('/:id/stats', getEventStats);

module.exports = router;
