const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const { getTimeline, createItem, updateItem, deleteItem, reorderItems } = require('../controllers/timelineController');

router.use(protect);
router.get('/:eventId',          getTimeline);
router.post('/',                 createItem);
router.put('/:eventId/reorder',  reorderItems);
router.put('/:id',               updateItem);
router.delete('/:id',            deleteItem);

module.exports = router;
