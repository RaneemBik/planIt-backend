const express = require('express');
const router  = express.Router();
const {
  addGuest, addBulkGuests, importCSV,
  getGuests, deleteGuest, getWhatsAppLink,
} = require('../controllers/guestController');
const { protect } = require('../middleware/auth');
const upload    = require('../middleware/upload');

router.use(protect);

router.post('/',           addGuest);
router.post('/bulk',       addBulkGuests);
router.post('/import-csv', upload.single('file'), importCSV);

router.get('/:eventId',                    getGuests);
router.delete('/:id',                      deleteGuest);
router.get('/:eventId/whatsapp/:guestId',  getWhatsAppLink);

module.exports = router;
