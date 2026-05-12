const request  = require('supertest');
const mongoose = require('mongoose');
const app      = require('../../src/app');

const TEST_DB    = 'mongodb://localhost:27017/planit_test';
const TEST_EMAIL = `guests_jest_${Date.now()}@planit.com`;
let token   = '';
let eventId = '';
let guestId = '';

beforeAll(async () => {
  await mongoose.connect(TEST_DB);
  const reg = await request(app).post('/api/auth/register')
    .send({ name:'Guest Tester', email:TEST_EMAIL, password:'Password123' });
  token = reg.body.token;

  const ev = await request(app).post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({ title:'Guest Test Event', type:'party', date:'2026-12-25', location:'Test Venue', budget:3000, guestCount:50 });
  eventId = ev.body.data._id;
}, 30000);

afterAll(async () => {
  const User  = require('../../src/models/User');
  const Event = require('../../src/models/Event');
  await User.deleteMany({ email: { $regex: /guests_jest_/ } });
  await Event.deleteMany({ title: 'Guest Test Event' });
  await mongoose.connection.close();
});

describe('POST /api/guests', () => {
  it('creates a guest with pending status', async () => {
    const res = await request(app).post('/api/guests')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId, name:'Alice Test', phone:'+96171234567', email:'alice@jest.com' });

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Alice Test');
    expect(res.body.data.status).toBe('pending');
    guestId = res.body.data._id;
  });

  it('rejects without eventId', async () => {
    const res = await request(app).post('/api/guests')
      .set('Authorization', `Bearer ${token}`)
      .send({ name:'No Event' });
    expect(res.status).toBe(500);
  });
});

describe('POST /api/guests/bulk', () => {
  it('creates multiple guests at once', async () => {
    const res = await request(app).post('/api/guests/bulk')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId, guests:[{ name:'Bob Bulk', phone:'+96170001111' }, { name:'Carol Bulk', email:'carol@jest.com' }] });

    expect(res.status).toBe(201);
    expect(res.body.count).toBe(2);
  });
});

describe('GET /api/guests/:eventId', () => {
  it('returns all guests for event', async () => {
    const res = await request(app).get(`/api/guests/${eventId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(3);
  });

  it('each guest has required fields', async () => {
    const res = await request(app).get(`/api/guests/${eventId}`)
      .set('Authorization', `Bearer ${token}`);

    const guest = res.body.data[0];
    expect(guest).toHaveProperty('_id');
    expect(guest).toHaveProperty('name');
    expect(guest).toHaveProperty('status');
    expect(guest).toHaveProperty('eventId');
  });
});

describe('GET /api/guests/:eventId/whatsapp/:guestId', () => {
  it('returns a WhatsApp link with wa.me URL', async () => {
    const res = await request(app).get(`/api/guests/${eventId}/whatsapp/${guestId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.link).toContain('wa.me');
    expect(res.body.data.message).toContain('invited');
  });
});

describe('DELETE /api/guests/:id', () => {
  it('deletes a guest successfully', async () => {
    const res = await request(app).delete(`/api/guests/${guestId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe('POST /api/rsvp/:guestId (public)', () => {
  let publicGuestId = '';

  beforeAll(async () => {
    const g = await request(app).post('/api/guests')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId, name:'RSVP Tester', phone:'+96170001234' });
    publicGuestId = g.body.data._id;
  });

  it('accepts RSVP without auth token', async () => {
    const res = await request(app).post(`/api/rsvp/${publicGuestId}`)
      .send({ status:'accepted' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('accepted');
  });

  it('rejects invalid status value', async () => {
    const res = await request(app).post(`/api/rsvp/${publicGuestId}`)
      .send({ status:'maybe' });
    expect(res.status).toBe(400);
  });

  it('gets RSVP info publicly', async () => {
    const res = await request(app).get(`/api/rsvp/${publicGuestId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.guest.name).toBe('RSVP Tester');
    expect(res.body.data.event.title).toBe('Guest Test Event');
  });
});
