const express = require('express');
const router  = express.Router();
const {
  getChecklist, addTask, updateTask, deleteTask,
} = require('../controllers/checklistController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/', addTask);
router.get('/:eventId', getChecklist);
router.put('/:id',    updateTask);
router.delete('/:id', deleteTask);

module.exports = router;
