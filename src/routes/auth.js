const express = require('express');
const router  = express.Router();
const { register, login, getMe, googleStart, googleCallback, forgotPassword, resetPassword, changePassword, updateProfile, sendVerifyCode } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/send-verify-code',  sendVerifyCode);
router.post('/register',          register);
router.post('/login',             login);
router.get('/me',                 protect, getMe);
router.get('/google',             googleStart);
router.get('/google/callback',    googleCallback);
router.post('/forgot-password',   forgotPassword);
router.post('/reset-password',    resetPassword);
router.put('/change-password',    protect, changePassword);
router.put('/profile',            protect, updateProfile);

module.exports = router;
