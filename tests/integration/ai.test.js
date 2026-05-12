const request  = require('supertest');
const mongoose = require('mongoose');
const app      = require('../../src/app');

const TEST_DB    = 'mongodb://localhost:27017/planit_test';
const TEST_EMAIL = `ai_jest_${Date.now()}@planit.com`;
let token   = '';
let eventId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB);
  const reg = await request(app).post('/api/auth/register')
    .send({ name:'AI Tester', email:TEST_EMAIL, password:'Password123' });
  token = reg.body.token;

  const ev = await request(app).post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({ title:'AI Integration Test', type:'wedding', date:'2026-12-25', location:'Grand Hall', budget:15000, guestCount:120 });
  eventId = ev.body.data._id;
}, 30000);

afterAll(async () => {
  const User  = require('../../src/models/User');
  const Event = require('../../src/models/Event');
  await User.deleteMany({ email: { $regex: /ai_jest_/ } });
  await Event.deleteMany({ title: 'AI Integration Test' });
  await mongoose.connection.close();
});

describe('GET /api/ai/analyze/:eventId', () => {
  it('returns full AI analysis from Gemini', async () => {
    const res = await request(app).get(`/api/ai/analyze/${eventId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const d = res.body.data;
    expect(typeof d.score).toBe('number');
    expect(d.score).toBeGreaterThanOrEqual(0);
    expect(d.score).toBeLessThanOrEqual(100);
    expect(Array.isArray(d.warnings)).toBe(true);
    expect(Array.isArray(d.suggestions)).toBe(true);
    expect(typeof d.budgetBreakdown).toBe('object');
    expect(['low','medium','high']).toContain(d.riskLevel);
    expect(typeof d.topPriority).toBe('string');
    expect(d.source).toBe('gemini-1.5-flash');
  }, 30000);

  it('budgetBreakdown sums approximately to event budget', async () => {
    const res = await request(app).get(`/api/ai/analyze/${eventId}`)
      .set('Authorization', `Bearer ${token}`);

    const bd    = res.body.data.budgetBreakdown;
    const total = Object.values(bd).reduce((a, b) => a + b, 0);
    // Allow ±5% tolerance
    expect(total).toBeGreaterThan(15000 * 0.95);
    expect(total).toBeLessThan(15000 * 1.05);
  }, 30000);

  it('returns 404 for non-existent event', async () => {
    const res = await request(app).get('/api/ai/analyze/000000000000000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/ai/budget-suggestions', () => {
  it('returns budget suggestions for valid input', async () => {
    const res = await request(app).post('/api/ai/budget-suggestions')
      .set('Authorization', `Bearer ${token}`)
      .send({ budget:5000, guestCount:80, type:'wedding' });

    expect(res.status).toBe(200);
    expect(typeof res.body.data.verdict).toBe('string');
    expect(typeof res.body.data.budgetBreakdown).toBe('object');
    expect(Array.isArray(res.body.data.tips)).toBe(true);
    expect(res.body.data.tips.length).toBeGreaterThan(0);
  }, 20000);

  it('breakdowns sum to input budget within tolerance', async () => {
    const res = await request(app).post('/api/ai/budget-suggestions')
      .set('Authorization', `Bearer ${token}`)
      .send({ budget:3000, guestCount:50, type:'party' });

    const bd    = res.body.data.budgetBreakdown;
    const total = Object.values(bd).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(3000 * 0.95);
    expect(total).toBeLessThan(3000 * 1.05);
  }, 20000);

  it('returns 400 when budget is missing', async () => {
    const res = await request(app).post('/api/ai/budget-suggestions')
      .set('Authorization', `Bearer ${token}`)
      .send({ guestCount:50, type:'party' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/ai/chat', () => {
  it('returns a text answer from Gemini', async () => {
    const res = await request(app).post('/api/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId, question:'What should I prioritize this week?' });

    expect(res.status).toBe(200);
    expect(typeof res.body.data.answer).toBe('string');
    expect(res.body.data.answer.length).toBeGreaterThan(10);
  }, 20000);

  it('returns 400 when question is missing', async () => {
    const res = await request(app).post('/api/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/ai/checklist-suggestions/:eventId', () => {
  it('returns prioritized task list', async () => {
    const res = await request(app).get(`/api/ai/checklist-suggestions/${eventId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.tasks)).toBe(true);
    expect(res.body.data.tasks.length).toBeGreaterThan(0);
  }, 20000);
});
