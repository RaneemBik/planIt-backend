const express = require('express');
const router  = express.Router();
const {
  analyze, analyzeEvent, getCachedAnalysis,
  budgetSuggestions, chat, checklistSuggestions,
} = require('../controllers/aiController');
const { protect, checkAiLimit } = require('../middleware/auth');

router.use(protect);

// ── FREE routes (no credit deduction, no AI limit check) ──────────────────────
// Serves the last saved analysis result — zero credits used
router.get('/cached/:eventId', getCachedAnalysis);

// ── PAID routes (credit deduction, AI limit enforced) ─────────────────────────
router.use(checkAiLimit);
router.post('/analyze',                       analyze);
router.get('/analyze/:eventId',               analyzeEvent);   // explicit refresh — costs 1 credit
router.post('/budget-suggestions',            budgetSuggestions);
router.post('/chat',                          chat);
router.get('/checklist-suggestions/:eventId', checklistSuggestions);

module.exports = router;
