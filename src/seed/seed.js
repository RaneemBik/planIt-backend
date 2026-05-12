const User = require('../models/User');
const Event = require('../models/Event');
const Guest = require('../models/Guest');
const GuestGroup = require('../models/GuestGroup');
const Checklist = require('../models/Checklist');
const Expense = require('../models/Expense');
const Timeline = require('../models/Timeline');
const Notification = require('../models/Notification');

const seed = async () => {
  await Promise.all([
    Notification.deleteMany({}),
    Timeline.deleteMany({}),
    Expense.deleteMany({}),
    Checklist.deleteMany({}),
    Guest.deleteMany({}),
    GuestGroup.deleteMany({}),
    Event.deleteMany({}),
    User.deleteMany({}),
  ]);

  const user = await User.create({
    name: 'Demo Planner',
    email: 'demo@planit.test',
    password: 'password123',
    isPremium: false,
    aiCreditsUsed: 0,
  });

  const event = await Event.create({
    userId: user._id,
    title: 'Gold Coast Wedding',
    type: 'wedding',
    date: new Date(Date.now() + 1000 * 60 * 60 * 24 * 60),
    location: 'Seaside Ballroom',
    budget: 12000,
    guestCount: 120,
    status: 'upcoming',
  });

  const familyGroup = await GuestGroup.create({
    eventId: event._id,
    name: 'Family',
    color: '#C9A24A',
    category: 'Family',
  });

  const friendsGroup = await GuestGroup.create({
    eventId: event._id,
    name: 'Friends',
    color: '#10B981',
    category: 'Friends',
  });

  await Guest.insertMany([
    {
      eventId: event._id,
      groupId: familyGroup._id,
      name: 'Layla Hassan',
      phone: '+1 555 010 2001',
      email: 'layla@example.com',
      status: 'accepted',
      checkedIn: false,
    },
    {
      eventId: event._id,
      groupId: friendsGroup._id,
      name: 'Omar Farouk',
      phone: '+1 555 010 2002',
      email: 'omar@example.com',
      status: 'pending',
      checkedIn: false,
    },
    {
      eventId: event._id,
      groupId: null,
      name: 'Amira Khan',
      phone: '+1 555 010 2003',
      email: 'amira@example.com',
      status: 'rejected',
      checkedIn: false,
    },
  ]);

  await Checklist.insertMany([
    { eventId: event._id, task: 'Confirm venue contract', status: 'done' },
    { eventId: event._id, task: 'Send RSVPs to all guests', status: 'pending' },
    { eventId: event._id, task: 'Finalize catering menu', status: 'pending' },
  ]);

  await Expense.insertMany([
    { eventId: event._id, category: 'Venue', amount: 4500, note: 'Ballroom reservation' },
    { eventId: event._id, category: 'Catering', amount: 3200, note: 'Tasting deposit' },
  ]);

  await Timeline.insertMany([
    {
      eventId: event._id,
      title: 'Ceremony',
      description: 'Outdoor ceremony by the sea',
      startTime: '16:00',
      endTime: '17:00',
      category: 'Ceremony',
      color: '#C9A24A',
      order: 1,
    },
    {
      eventId: event._id,
      title: 'Reception',
      description: 'Cocktail hour and dinner',
      startTime: '17:30',
      endTime: '22:00',
      category: 'Reception',
      color: '#10B981',
      order: 2,
    },
  ]);

  await Notification.create({
    userId: user._id,
    type: 'system',
    title: 'Welcome to PlanIt',
    message: 'Your demo workspace is ready. Start exploring your event dashboard.',
    read: false,
    eventId: event._id,
    link: `/events/${event._id}`,
  });

  return { user, event };
};

module.exports = seed;
