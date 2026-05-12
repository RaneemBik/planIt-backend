const express = require('express');
const path    = require('path');
const { protect } = require('../middleware/auth');
const { createImageUpload } = require('../middleware/imageUpload');

const router = express.Router();

const buildUrl = (req, subdir, filename) => {
  const baseUrl   = `${req.protocol}://${req.get('host')}`;
  const safeSubdir = subdir.split(path.sep).join('/');
  return `${baseUrl}/uploads/${safeSubdir}/${filename}`;
};

const eventImageUpload   = createImageUpload('events/covers');
const profileImageUpload = createImageUpload('profiles');

// Generic event image upload (replaces all public-event specific routes)
router.post('/event-image', protect, eventImageUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const url = buildUrl(req, 'events/covers', req.file.filename);
  res.json({ success: true, url, data: { url } });
});

// Profile image upload
router.post('/profile-image', protect, profileImageUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const url = buildUrl(req, 'profiles', req.file.filename);
  res.json({ success: true, url, data: { url } });
});

module.exports = router;
