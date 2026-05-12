const express = require('express');
const router  = express.Router();
const { getExpenses, addExpense, deleteExpense } = require('../controllers/expenseController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/',         addExpense);
router.get('/:eventId',  getExpenses);
router.delete('/:id',    deleteExpense);

module.exports = router;
