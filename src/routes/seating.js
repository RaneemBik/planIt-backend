const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const {
  getTables, createTable, updateTable, deleteTable,
  assignSeat, unassignSeat, autoAssign, resetSeating,
} = require('../controllers/seatingController');

router.use(protect);
router.get('/:eventId',                           getTables);
router.post('/',                                  createTable);
router.put('/:id',                                updateTable);
router.delete('/:id',                             deleteTable);
router.post('/:tableId/assign',                   assignSeat);
router.delete('/:tableId/unassign/:guestId',      unassignSeat);
router.post('/:eventId/auto-assign',              autoAssign);
router.post('/:eventId/reset',                    resetSeating);

module.exports = router;
