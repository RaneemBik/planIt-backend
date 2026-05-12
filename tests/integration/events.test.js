const request  = require('supertest');
const mongoose = require('mongoose');
const app      = require('../../src/app');

const TEST_DB = 'mongodb://localhost:27017/planit_test';
let token     = '';
let eventId   = '';

const TEST_EMAIL = `events_jest_${Date.now()}@planit.com`;

beforeAll(async () => {
  await mongoose.connect(TEST_DB);

  // Register and get token
  const reg = await request(app).post('/api/auth/register')
    .send({ name: 'Events Tester', email: TEST_EMAIL, password: 'Password123' });
  token = reg.body.token;
});

afterAll(async () => {
  const User  = require('../../src/models/User');
  const Event = require('../../src/models/Event');
  await User.deleteMany({ email: { $regex: /events_jest_/ } });
  await Event.deleteMany({ title: { $regex: /Jest Test Event/ } });
  await mongoose.connection.close();
});

describe('POST /api/events', () => {
  it('creates an event with AI-generated checklist', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ title:'Jest Test Event', type:'wedding', date:'2026-12-25', location:'Test Hall', budget:10000, guestCount:100 });

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Jest Test Event');
    expect(res.body.data.type).toBe('wedding');
    expect(res.body.data.budget).toBe(10000);
    eventId = res.body.data._id;
  }, 30000); // Allow time for AI checklist generation

  it('rejects event without required fields', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Incomplete' });

    expect(res.status).toBe(500);
  });

  it('rejects without auth token', async () => {
    const res = await request(app).post('/api/events')
      .send({ title:'No Auth', type:'party', date:'2026-12-25', location:'X', budget:1000, guestCount:10 });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/events', () => {
  it('returns events for authenticated user', async () => {
    const res = await request(app).get('/api/events')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/events/:id', () => {
  it('returns event by id', async () => {
    const res = await request(app).get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(eventId);
  });

  it('returns 404 for non-existent id', async () => {
    const res = await request(app).get('/api/events/000000000000000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/events/:id', () => {
  it('updates event fields', async () => {
    const res = await request(app).put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Jest Test Event Updated' });
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Jest Test Event Updated');
  });
});

describe('GET /api/events/:id/stats', () => {
  it('returns stats with correct shape', async () => {
    const res = await request(app).get(`/api/events/${eventId}/stats`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('guests');
    expect(res.body.data).toHaveProperty('checklist');
    expect(res.body.data).toHaveProperty('budget');
    expect(res.body.data.guests).toHaveProperty('total');
    expect(res.body.data.checklist).toHaveProperty('progress');
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes event and returns success', async () => {
    const res = await request(app).delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns 404 after deletion', async () => {
    const res = await request(app).get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
