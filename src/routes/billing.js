const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const { checkout, getStatus, cancelSubscription } = require('../controllers/billingController');

router.post('/checkout', protect, checkout);
router.post('/cancel',   protect, cancelSubscription);
router.get('/status',    protect, getStatus);

module.exports = router;
