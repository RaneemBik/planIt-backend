const Event     = require('../models/Event');
const Guest     = require('../models/Guest');
const Checklist = require('../models/Checklist');
const Expense   = require('../models/Expense');
const User      = require('../models/User');
const { AI_FREE_CREDITS } = require('../models/User');
const { callAI } = require('../services/geminiService');

// ─── Location Context Builder ────────────────────────────────────────────────
// Generates a rich, realistic location-aware pricing context block for every AI prompt.
// Based on empirical local pricing research, NOT US default assumptions.
function buildLocationContext(country, city) {
  const loc = (country || '').toLowerCase();
  const cty = (city    || '').toLowerCase();

  const CONTEXTS = {
    // ── Middle East ──────────────────────────────────────────────────────────
    lebanon: {
      label: 'Lebanon',
      currency: 'USD (commonly used in Lebanon)',
      economy: 'emerging / post-crisis',
      weddingCost: {
        budgetTier:    { min: 3000,  max: 8000,  desc: 'Budget wedding (small venue, basic catering, home or small hall)' },
        midTier:       { min: 8000,  max: 20000, desc: 'Mid-range wedding (decent hall, full catering, DJ, decoration)' },
        premiumTier:   { min: 20000, max: 60000, desc: 'Premium/luxury wedding (5-star hotel, full production, photography)' },
        perGuestRange: '$30–$80/guest all-inclusive',
        venueRange:    '$500–$5000 depending on city and tier',
      },
      birthdayCost:  { budgetPerGuest: '$5–$15', midPerGuest: '$15–$35', highPerGuest: '$35–$80' },
      cateringNote:  'Full Lebanese mezze catering for 100 guests: $1500–$4000. Western-style buffet: $3000–$8000.',
      djNote:        'Professional DJ for 4–6 hours: $300–$800',
      decorNote:     'Full floral + decoration: $500–$2000 mid-range',
      venueNote:     'Halls in Sidon/South Lebanon are significantly cheaper than Beirut. $300–$1500/night.',
      insight:       'Lebanon has strong local event industry with competitive pricing. A $6000 USD budget can support a decent mid-range wedding for 80–120 guests.',
      cities: {
        sidon:   'South Lebanon — local venues are very affordable, strong family-oriented event culture. $500–$1500 halls.',
        beirut:  'More expensive than other Lebanese cities. Expect 2–3x higher venue costs.',
        tripoli: 'Northern Lebanon — similar affordability to South Lebanon.',
        jounieh: 'Mid-range coastal area, popular for events.',
      },
    },
    jordan: {
      label: 'Jordan',
      currency: 'JOD (1 JOD ≈ 1.41 USD)',
      economy: 'middle income',
      weddingCost: {
        budgetTier:  { min: 2000,  max: 6000,  desc: 'Budget wedding' },
        midTier:     { min: 6000,  max: 20000, desc: 'Mid-range wedding' },
        premiumTier: { min: 20000, max: 80000, desc: 'Luxury wedding' },
        perGuestRange: '$25–$70/guest all-inclusive',
      },
      insight: 'Jordan has a developed events market. $6000 USD can support a solid 80–150 guest wedding outside Amman.',
    },
    egypt: {
      label: 'Egypt',
      currency: 'EGP (Egyptian Pound — low USD equivalent)',
      economy: 'developing / local currency inflation',
      weddingCost: {
        midTier:     { min: 50000, max: 200000, desc: 'EGP 50,000–200,000 for mid-range wedding' },
        perGuestRange: 'EGP 500–2000/guest',
      },
      insight: 'Egypt has very low USD-equivalent event costs due to currency exchange. $3000–$6000 USD is a generous mid-range wedding budget for 100–200 guests.',
    },
    'saudi arabia': {
      label: 'Saudi Arabia',
      currency: 'SAR (1 SAR ≈ 0.27 USD)',
      economy: 'high income / Gulf pricing',
      weddingCost: {
        budgetTier:  { min: 30000,  max: 80000,  desc: 'Budget SAR (~$8k–$21k USD)' },
        midTier:     { min: 80000,  max: 250000, desc: 'Mid-range SAR' },
        premiumTier: { min: 250000, max: 1000000, desc: 'Luxury Gulf wedding' },
      },
      insight: 'Gulf weddings are typically large and lavish. $6000 USD is a conservative budget for a small intimate gathering only.',
    },
    uae: {
      label: 'UAE (Dubai/Abu Dhabi)',
      currency: 'AED (1 AED ≈ 0.27 USD)',
      economy: 'very high income / luxury market',
      weddingCost: {
        budgetTier:  { min: 30000, max: 100000, desc: 'Budget UAE wedding (~$8k–$27k USD)' },
        midTier:     { min: 100000, max: 400000, desc: 'Mid-range UAE wedding' },
      },
      insight: 'UAE has premium event pricing. $6000 USD only covers a very small intimate gathering.',
    },
    turkey: {
      label: 'Turkey',
      currency: 'TRY (Turkish Lira — high inflation, low USD value)',
      economy: 'developing / high inflation',
      insight: 'Turkey offers excellent value in USD. $6000 USD can support a very high quality wedding for 100–200 guests, especially outside Istanbul.',
    },
    india: {
      label: 'India',
      currency: 'INR (Indian Rupee — very low USD equivalent)',
      economy: 'developing / very affordable event costs',
      insight: 'India has extremely affordable event costs in USD terms. $6000 USD represents a comfortable mid-range wedding budget for 100–300 guests in most cities.',
    },
    pakistan: {
      label: 'Pakistan',
      currency: 'PKR (Pakistani Rupee)',
      economy: 'developing / affordable',
      insight: 'Pakistan has very affordable event costs in USD terms. $3000–$6000 USD can support a mid-to-large family wedding.',
    },
    // ── Western Europe / UK ──────────────────────────────────────────────────
    'united kingdom': {
      label: 'United Kingdom',
      currency: 'GBP (1 GBP ≈ 1.27 USD)',
      economy: 'high income',
      weddingCost: {
        budgetTier:  { min: 5000,  max: 12000, desc: 'Budget UK wedding, max ~80 guests' },
        midTier:     { min: 12000, max: 30000, desc: 'Average UK wedding' },
        premiumTier: { min: 30000, max: 100000, desc: 'Premium wedding' },
        perGuestRange: '£80–£200/guest',
      },
      insight: 'UK event costs are high. $6000 USD is a tight budget for a 50–60 guest wedding.',
    },
    france: {
      label: 'France',
      currency: 'EUR (1 EUR ≈ 1.08 USD)',
      economy: 'high income',
      insight: 'France has high event costs similar to UK. $6000 is a tight budget for 30–50 guests.',
    },
    germany: {
      label: 'Germany',
      currency: 'EUR',
      economy: 'high income',
      insight: 'Germany: similar to France for event costs. $6000 covers a small intimate event.',
    },
    // ── North America ────────────────────────────────────────────────────────
    'united states': {
      label: 'United States',
      currency: 'USD',
      economy: 'high income',
      weddingCost: {
        budgetTier:  { min: 10000, max: 20000, desc: 'Budget US wedding, 50–80 guests' },
        midTier:     { min: 20000, max: 40000, desc: 'Average US wedding' },
        premiumTier: { min: 40000, max: 150000, desc: 'Premium US wedding' },
        perGuestRange: '$150–$300/guest average',
      },
      insight: 'US weddings average $30,000. $6000 USD is a very tight budget and requires significant DIY.',
    },
    usa: { /* alias */ label: 'United States', currency: 'USD', insight: 'US weddings average $30,000. $6000 is tight and requires DIY.' },
    canada: {
      label: 'Canada',
      currency: 'CAD (1 CAD ≈ 0.73 USD)',
      economy: 'high income',
      insight: 'Canada event costs are similar to US. $6000 CAD is a very tight wedding budget.',
    },
  };

  // Match country
  let ctx = CONTEXTS[loc] || null;
  if (!ctx) {
    // Fuzzy match
    for (const key of Object.keys(CONTEXTS)) {
      if (loc.includes(key) || key.includes(loc)) { ctx = CONTEXTS[key]; break; }
    }
  }

  if (!ctx) {
    // Generic non-US context
    return `
LOCATION CONTEXT:
Country: ${country || 'Unknown'} | City: ${city || 'Unknown'}
IMPORTANT: Do NOT default to US pricing standards. Assess the user's country's local economy and event cost norms.
If the country has a weaker currency or lower cost of living than the USA, adjust all recommendations accordingly.
A budget that seems "low" by US standards may be perfectly adequate or even generous in this country.
`;
  }

  const cityNote = ctx.cities && cty
    ? Object.entries(ctx.cities).find(([k]) => cty.includes(k) || k.includes(cty))?.[1] || ''
    : '';

  return `
LOCATION & ECONOMY CONTEXT (CRITICAL — MUST INFORM ALL RECOMMENDATIONS):
Country: ${ctx.label}${city ? ` | City: ${city}` : ''}
Currency: ${ctx.currency}
Economy: ${ctx.economy}
${cityNote ? `City Note: ${cityNote}` : ''}
${ctx.weddingCost ? `
Wedding Budget Benchmarks (${ctx.label}):
- Budget tier: $${ctx.weddingCost.budgetTier?.min?.toLocaleString()}–$${ctx.weddingCost.budgetTier?.max?.toLocaleString()} (${ctx.weddingCost.budgetTier?.desc || ''})
- Mid-range tier: $${ctx.weddingCost.midTier?.min?.toLocaleString()}–$${ctx.weddingCost.midTier?.max?.toLocaleString()} (${ctx.weddingCost.midTier?.desc || ''})
- Per-guest range: ${ctx.weddingCost.perGuestRange || 'varies'}
${ctx.cateringNote ? `- Catering: ${ctx.cateringNote}` : ''}
${ctx.djNote ? `- DJ/Music: ${ctx.djNote}` : ''}
${ctx.decorNote ? `- Decoration: ${ctx.decorNote}` : ''}
${ctx.venueNote ? `- Venue: ${ctx.venueNote}` : ''}` : ''}
${ctx.birthdayCost ? `Birthday/Party Costs: Budget ${ctx.birthdayCost.budgetPerGuest}/guest, Mid ${ctx.birthdayCost.midPerGuest}/guest` : ''}
Local Market Insight: ${ctx.insight}

RULE: Generate ALL recommendations, budget breakdowns, and advice based on ${ctx.label} local pricing.
DO NOT use US market assumptions. What is "tight" in the US may be "generous" in ${ctx.label}.
`;
}

// ─── Get user's country/city ─────────────────────────────────────────────────
async function getUserLocation(userId) {
  try {
    const user = await User.findById(userId).select('country city');
    return { country: user?.country || '', city: user?.city || '' };
  } catch { return { country: '', city: '' }; }
}


// ─── Deduct 1 AI credit after successful response (free users only) ──────────
async function deductAiCredit(userId, isPremium, count = 1) {
  if (isPremium) return; // premium = unlimited, no deduction
  try {
    await User.findByIdAndUpdate(userId, { $inc: { aiCreditsUsed: count } });
  } catch (err) {
    console.error('[AI] Failed to deduct credit:', err.message);
  }
}

// Helper: build current credit info for a user
async function getCreditsInfo(userId) {
  const u = await User.findById(userId).select('isPremium aiCreditsUsed');
  const remaining = u.isPremium ? null : Math.max(0, AI_FREE_CREDITS - (u.aiCreditsUsed || 0));
  return { aiCreditsRemaining: remaining, isPremium: u.isPremium };
}

// ─── GET /ai/cached/:eventId — FREE, no deduction, returns last saved analysis ─
exports.getCachedAnalysis = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    const { aiCreditsRemaining } = await getCreditsInfo(req.user.id);

    if (event.aiCache?.data) {
      // Return cached — zero credits deducted
      return res.json({ success: true, data: event.aiCache.data, cached: true, cacheAge: event.aiCache.updatedAt, aiCreditsRemaining });
    }

    // No cache yet — return null so frontend knows to prompt user to run analysis
    return res.json({ success: true, data: null, cached: false, aiCreditsRemaining });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Full event analysis ─────────────────────────────────────────────────────
async function geminiAnalyze({ event, guests, checklist, expenses, country, city }) {
  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const checklistProgress = checklist.length
    ? Math.round(checklist.filter(c => c.status === 'done').length / checklist.length * 100) : 0;
  const daysUntil  = Math.ceil((new Date(event.date) - new Date()) / 86400000);
  const locationCtx = buildLocationContext(country, city);

  const prompt = `You are an expert event planning AI inside PlanIt.
${locationCtx}
Analyze this event and return ONLY a valid JSON object — no markdown, no text outside the JSON.

EVENT DATA:
- Title: ${event.title}
- Type: ${event.type}
- Date: ${new Date(event.date).toDateString()} (${daysUntil} days away)
- Location (event venue): ${event.location}
- Budget: $${event.budget}
- Expected Guests: ${event.guestCount}
- Confirmed RSVPs: ${guests.filter(g => g.status === 'accepted').length}
- Pending RSVPs: ${guests.filter(g => g.status === 'pending').length}
- Declined RSVPs: ${guests.filter(g => g.status === 'rejected').length}
- Total Spent So Far: $${totalSpent}
- Checklist Progress: ${checklistProgress}% (${checklist.filter(c => c.status === 'done').length} of ${checklist.length} done)
- Pending Tasks: ${checklist.filter(c => c.status === 'pending').map(c => c.task).join(', ') || 'none'}
- Recorded Expenses: ${expenses.map(e => `${e.category}: $${e.amount}`).join(', ') || 'none'}

Return EXACTLY this JSON structure. Every field is mandatory:
{
  "score": <integer 0-100 planning health score>,
  "scoreLabel": "<one sentence describing planning status>",
  "riskLevel": "<low|medium|high>",
  "topPriority": "<single most urgent specific action>",
  "warnings": ["<specific risk with concrete numbers — max 5 items>"],
  "suggestions": ["<specific locally-appropriate actionable tip — 4 to 6 items. Must reference local ${country || 'market'} pricing and vendors>"],
  "budgetBreakdown": {
    "Food": <integer dollar amount based on ${country || 'local'} catering costs>,
    "Venue": <integer based on ${country || 'local'} venue pricing>,
    "Decoration": <integer>,
    "Music": <integer>,
    "Misc": <integer>
  },
  "budgetInsight": "<2-3 sentences explaining whether this budget is adequate for a ${event.type} in ${country || 'this location'} with ${event.guestCount} guests, and what it realistically covers locally>",
  "checklistItems": ["<priority planning task — 8 to 12 items ordered by urgency>"]
}
Strict rules:
1. budgetBreakdown values must sum to exactly $${event.budget}
2. All suggestions must be culturally and economically appropriate for ${country || 'the user'}'s location
3. Do NOT compare to US market unless the user is in the US
4. Return ONLY the JSON`;

  const result = await callAI(prompt);
  return { ...result, checklistProgress, source: 'openrouter' };
}

// ─── Budget suggestions ──────────────────────────────────────────────────────
async function geminiBudgetSuggestions({ budget, guestCount, type, country, city, summary }) {
  const perGuest    = guestCount > 0 ? Math.round(budget / guestCount) : budget;
  const locationCtx = buildLocationContext(country, city);
  const summaryCtx  = summary ? `\nUSER'S VISION & PREFERENCES:\n"${summary}"\nConsider this vision when tailoring your suggestions and breakdown.\n` : '';

  const prompt = `You are an expert event planner.
${locationCtx}
A user is planning a ${type} event.
Budget: $${budget} | Guests: ${guestCount} | Per-guest budget: $${perGuest}/guest
${summaryCtx}
Based on LOCAL pricing in ${country || 'the user\'s country'}, evaluate this budget honestly.
If the local market makes this budget adequate or generous, say so — do NOT default to US pricing judgements.

Return ONLY this exact JSON (no markdown):
{
  "verdict": "<one honest sentence about whether this budget is tight/adequate/generous for a ${type} with ${guestCount} guests in ${country || 'this location'}, considering the user's vision if provided>",
  "perGuestAssessment": "<one sentence about per-guest cost in local market context>",
  "budgetBreakdown": {
    "Food": <integer>,
    "Venue": <integer>,
    "Decoration": <integer>,
    "Music": <integer>,
    "Misc": <integer>
  },
  "warnings": ["<any genuine concern — empty array if none>"],
  "tips": [
    "<specific locally-relevant cost-saving tip${summary ? ' aligned with user vision' : ''}>",
    "<tip 2>",
    "<tip 3>",
    "<tip 4>"
  ]
}
budgetBreakdown integers must sum to exactly ${budget}.
Tips must reference realistic local ${country || 'market'} options and vendors.`;

  return await callAI(prompt);
}

// ─── Checklist generator ─────────────────────────────────────────────────────
async function geminiChecklist({ type, guestCount, budget, location, existingTasks, country, city }) {
  const locationCtx = buildLocationContext(country, city);

  const prompt = `You are an expert event planner.
${locationCtx}
Generate a prioritized checklist for this event.

Event type: ${type}
Guest count: ${guestCount}
Budget: $${budget}
Venue location: ${location}
Already have these tasks: ${existingTasks.length > 0 ? existingTasks.join(', ') : 'none'}

Return ONLY this JSON:
{
  "tasks": [
    "<most urgent task first>",
    ...10 to 14 tasks, ordered by urgency, no duplicates of existing tasks above
  ]
}
Tasks must be specific to a ${type} event with ${guestCount} guests in ${country || 'this location'}.
Include locally-relevant tasks (e.g. local vendor booking timelines, local permit requirements if applicable).`;

  return await callAI(prompt);
}

// ─── Route handlers ──────────────────────────────────────────────────────────

exports.analyzeEvent = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    const [guests, checklist, expenses, loc] = await Promise.all([
      Guest.find({ eventId: req.params.eventId }),
      Checklist.find({ eventId: req.params.eventId }),
      Expense.find({ eventId: req.params.eventId }),
      getUserLocation(req.user.id),
    ]);

    const result = await geminiAnalyze({ event, guests, checklist, expenses, country: loc.country, city: loc.city });

    // Save to cache so future reads are FREE
    await Event.findByIdAndUpdate(req.params.eventId, {
      'aiCache.data': result,
      'aiCache.updatedAt': new Date(),
    });

    // Deduct 1 credit — this is a PAID call (explicit user action or first-time)
    await deductAiCredit(req.user.id, req.user.isPremium);
    const { aiCreditsRemaining } = await getCreditsInfo(req.user.id);
    console.log(`[AI] Analyzed "${event.title}" — score: ${result.score} | credits remaining: ${aiCreditsRemaining}`);
    res.json({ success: true, data: result, cached: false, aiCreditsRemaining });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.analyze = async (req, res) => {
  if (req.body.eventId) { req.params = { eventId: req.body.eventId }; return exports.analyzeEvent(req, res); }
  res.status(400).json({ success: false, message: 'eventId is required' });
};

exports.budgetSuggestions = async (req, res) => {
  try {
    const { budget, guestCount, type, summary } = req.body;
    if (!budget || !type) return res.status(400).json({ success: false, message: 'budget and type are required' });
    const loc = await getUserLocation(req.user.id);
    const result = await geminiBudgetSuggestions({ budget: Number(budget), guestCount: Number(guestCount) || 0, type, country: loc.country, city: loc.city, summary });
    // Deduct extra credit if summary provided
    const creditsToDeduct = summary?.trim() ? 2 : 1;
    await deductAiCredit(req.user.id, req.user.isPremium, creditsToDeduct);
    const { aiCreditsRemaining } = await getCreditsInfo(req.user.id);
    res.json({ success: true, data: result, aiCreditsRemaining });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.chat = async (req, res) => {
  try {
    const { eventId, question } = req.body;
    if (!question?.trim()) return res.status(400).json({ success: false, message: 'question is required' });

    const event = await Event.findOne({ _id: eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    const [guests, checklist, expenses, loc] = await Promise.all([
      Guest.find({ eventId }),
      Checklist.find({ eventId }),
      Expense.find({ eventId }),
      getUserLocation(req.user.id),
    ]);

    const locationCtx = buildLocationContext(loc.country, loc.city);

    const prompt = `You are PlanIt's expert event planning AI assistant.
${locationCtx}
EVENT CONTEXT:
- Name: ${event.title} (${event.type})
- Date: ${new Date(event.date).toDateString()}
- Location: ${event.location}
- Budget: $${event.budget} | Guests: ${event.guestCount}
- Confirmed: ${guests.filter(g => g.status === 'accepted').length}
- Total Spent: $${expenses.reduce((s, e) => s + e.amount, 0)}
- Checklist: ${checklist.filter(c => c.status === 'done').length}/${checklist.length} tasks done

USER QUESTION: ${question}

Answer in 2-4 sentences. Be specific to this event's data. Reference local ${loc.country || 'market'} context when relevant. Plain text only — no markdown.`;

    const answer = await callAI(prompt, true);
    // Deduct 1 credit after successful AI response
    await deductAiCredit(req.user.id, req.user.isPremium);
    const { aiCreditsRemaining } = await getCreditsInfo(req.user.id);
    res.json({ success: true, data: { answer }, aiCreditsRemaining });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.checklistSuggestions = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.eventId, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });

    const [checklist, loc] = await Promise.all([
      Checklist.find({ eventId: req.params.eventId }),
      getUserLocation(req.user.id),
    ]);

    const result = await geminiChecklist({
      type: event.type, guestCount: event.guestCount,
      budget: event.budget, location: event.location,
      existingTasks: checklist.map(c => c.task),
      country: loc.country, city: loc.city,
    });

    // Deduct 1 credit after successful AI response
    await deductAiCredit(req.user.id, req.user.isPremium);
    const { aiCreditsRemaining } = await getCreditsInfo(req.user.id);
    res.json({ success: true, data: { tasks: result.tasks }, aiCreditsRemaining });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
