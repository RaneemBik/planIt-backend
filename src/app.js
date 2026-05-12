const express      = require('express');
const cors         = require('cors');
const path         = require('path');
const errorHandler = require('./middleware/errorHandler');
require('dotenv').config();

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth',          require('./routes/auth'));
app.use('/api/events',        require('./routes/events'));
app.use('/api/guests',        require('./routes/guests'));
app.use('/api/rsvp',          require('./routes/rsvp'));
app.use('/api/checklist',     require('./routes/checklist'));
app.use('/api/expenses',      require('./routes/expenses'));
app.use('/api/ai',            require('./routes/ai'));
app.use('/api/uploads',       require('./routes/uploads'));
app.use('/api/groups',        require('./routes/groups'));
app.use('/api/seating',       require('./routes/seating'));
app.use('/api/timeline',      require('./routes/timeline'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/billing',       require('./routes/billing'));

app.get('/api/health', (_, res) => res.json({ success: true, message: 'PlanIt API running', timestamp: new Date() }));
app.use('*', (req, res) => res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` }));
app.use(errorHandler);

module.exports = app;
