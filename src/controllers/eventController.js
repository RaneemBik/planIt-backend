const Event     = require('../models/Event');
const Checklist = require('../models/Checklist');
const Guest     = require('../models/Guest');
const Expense   = require('../models/Expense');
const User      = require('../models/User');
const { callAI } = require('../services/geminiService');

async function generateChecklistViaAI(event) {
  const prompt = `You are an expert event planner. Generate a prioritized checklist for this new event.

Event type: ${event.type}
Title: ${event.title}
Date: ${new Date(event.date).toDateString()}
Location: ${event.location}
Expected guests: ${event.guestCount}
Budget: $${event.budget}

Return ONLY this JSON — no markdown, no text outside:
{
  "tasks": [
    "<most urgent task>",
    "<task 2>",
    ...10 to 14 tasks ordered by urgency and priority for this specific ${event.type} event
  ]
}`;
  try {
    const result = await callAI(prompt);
    return result.tasks || [];
  } catch (err) {
    console.error('[Gemini] Checklist generation failed:', err.message);
    return [];
  }
}

// POST /api/events
exports.createEvent = async (req, res) => {
  try {
    const { title, type, date, location, budget, guestCount, generateAiChecklist } = req.body;
    const event = await Event.create({
      userId: req.user.id, title, type, date, location,
      budget: Number(budget), guestCount: Number(guestCount) || 0,
    });

    // Get full user to check AI credits
    const { AI_FREE_CREDITS } = require('../models/User');
    const user = await User.findById(req.user.id);
    const creditsUsed = user.aiCreditsUsed || 0;
    const userAiLimitReached = !user.isPremium && creditsUsed >= AI_FREE_CREDITS;

    // Generate AI checklist only if:
    //  - user explicitly wants it (generateAiChecklist !== false)
    //  - user still has AI credits remaining
    // NOTE: Creating an event does NOT deduct any AI credits.
    //       Credits are only deducted by the /api/ai/* endpoints after a successful AI response.
    const shouldGenerateAI = generateAiChecklist !== false && !userAiLimitReached;
    if (shouldGenerateAI) {
      const tasks = await generateChecklistViaAI(event);
      if (tasks.length > 0) {
        await Checklist.insertMany(tasks.map(task => ({ eventId: event._id, task, status: 'pending' })));
      }
      // No credit deduction here — event creation never affects credits
    }

    res.status(201).json({ success: true, data: event });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/events
exports.getEvents = async (req, res) => {
  try {
    const events = await Event.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({ success: true, data: events });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id
exports.getEvent = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.id, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    res.json({ success: true, data: event });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/events/:id
exports.updateEvent = async (req, res) => {
  try {
    const event = await Event.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    res.json({ success: true, data: event });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/events/:id
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
    const EventTable   = require('../models/EventTable');
    const TimelineItem = require('../models/TimelineItem');
    await Promise.all([
      Guest.deleteMany({ eventId: req.params.id }),
      Checklist.deleteMany({ eventId: req.params.id }),
      Expense.deleteMany({ eventId: req.params.id }),
      EventTable.deleteMany({ eventId: req.params.id }),
      TimelineItem.deleteMany({ eventId: req.params.id }),
    ]);
    res.json({ success: true, message: 'Event deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/events/:id/stats
exports.getEventStats = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.id, userId: req.user.id });
    if (!event) return res.status(403).json({ success: false, message: 'Not authorized' });

    const EventTable   = require('../models/EventTable');
    const TimelineItem = require('../models/TimelineItem');

    const [guests, checklist, expenses, tables, timelineItems] = await Promise.all([
      Guest.find({ eventId: req.params.id }),
      Checklist.find({ eventId: req.params.id }),
      Expense.find({ eventId: req.params.id }),
      EventTable.find({ eventId: req.params.id }),
      TimelineItem.find({ eventId: req.params.id }),
    ]);

    const totalSpent   = expenses.reduce((s, e) => s + e.amount, 0);
    const totalSeats   = tables.reduce((s, t) => s + t.maxSeats, 0);
    const occupiedSeats= tables.reduce((s, t) => s + t.seats.filter(x => x.guestId).length, 0);
    const now    = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const toMin  = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

    res.json({
      success: true,
      data: {
        guests: {
          total:     guests.length,
          accepted:  guests.filter(g => g.status === 'accepted').length,
          rejected:  guests.filter(g => g.status === 'rejected').length,
          pending:   guests.filter(g => g.status === 'pending').length,
          checkedIn: guests.filter(g => g.checkedIn).length,
        },
        checklist: {
          total:    checklist.length,
          done:     checklist.filter(c => c.status === 'done').length,
          pending:  checklist.filter(c => c.status === 'pending').length,
          progress: checklist.length
            ? Math.round(checklist.filter(c => c.status === 'done').length / checklist.length * 100) : 0,
        },
        budget: {
          total:     event.budget,
          spent:     totalSpent,
          remaining: event.budget - totalSpent,
        },
        timeline: {
          total:     timelineItems.length,
          completed: timelineItems.filter(i => toMin(i.endTime) < nowMin).length,
          upcoming:  timelineItems.filter(i => toMin(i.startTime) > nowMin).length,
          active:    timelineItems.filter(i => toMin(i.startTime) <= nowMin && toMin(i.endTime) > nowMin).length,
        },
        seating: {
          tables:    tables.length,
          totalSeats,
          occupied:  occupiedSeats,
          available: totalSeats - occupiedSeats,
          unassigned: guests.length - occupiedSeats,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
