const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const {
  getGroups, createGroup, updateGroup, deleteGroup,
  assignGuest, unassignGuest,
} = require('../controllers/guestGroupController');

router.use(protect);
router.get('/:eventId',             getGroups);
router.post('/',                    createGroup);
router.put('/:id',                  updateGroup);
router.delete('/:id',               deleteGroup);
router.post('/:id/assign',          assignGuest);
router.delete('/:id/assign/:guestId', unassignGuest);

module.exports = router;
