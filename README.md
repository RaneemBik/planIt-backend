# PlanIt Backend API

Node.js + Express + MongoDB REST API for PlanIt Event Planning Platform.

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment
```bash
cp .env.example .env
# Edit .env — set MONGO_URI and JWT_SECRET
```

### 3. Start MongoDB
Make sure MongoDB is running locally:
```bash
mongod
```
Or use MongoDB Atlas — paste your connection string in MONGO_URI.

### 4. Start the server
```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

API will be available at: **http://localhost:5000**

---

## API Endpoints

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Get current user (auth required) |

### Events
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/events | Create event (auto-generates checklist) |
| GET | /api/events | Get all user events |
| GET | /api/events/:id | Get single event |
| PUT | /api/events/:id | Update event |
| DELETE | /api/events/:id | Delete event + cascade |
| GET | /api/events/:id/stats | Get live stats |

### Guests
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/guests | Add single guest |
| POST | /api/guests/bulk | Bulk add guests |
| POST | /api/guests/import-csv | Import from CSV file |
| GET | /api/guests/:eventId | Get guests for event |
| DELETE | /api/guests/:id | Delete guest |
| GET | /api/guests/:eventId/whatsapp/:guestId | Get WhatsApp invite link |

### RSVP (Public — no auth needed)
| Method | Route | Description |
|--------|-------|-------------|
| GET | /api/rsvp/:guestId | Get invitation info |
| POST | /api/rsvp/:guestId | Submit RSVP response |

### Checklist
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/checklist | Add task |
| GET | /api/checklist/:eventId | Get checklist |
| PUT | /api/checklist/:id | Update task status |
| DELETE | /api/checklist/:id | Delete task |

### Expenses
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/expenses | Add expense |
| GET | /api/expenses/:eventId | Get expenses |
| DELETE | /api/expenses/:id | Delete expense |

### AI Analysis
| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/ai/analyze | Analyze by eventId or raw input |
| GET | /api/ai/analyze/:eventId | Analyze specific event |

---

## CSV Import Format

Supported column names (case-insensitive):
- Name / name / Full Name
- Phone / phone / Phone 1 - Value / Mobile
- Email / email / E-mail

Example CSV:
```csv
Name,Phone,Email
Alice Johnson,+1234567890,alice@email.com
Bob Smith,+0987654321,bob@email.com
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 5000 |
| MONGO_URI | MongoDB connection string | mongodb://localhost:27017/planit |
| JWT_SECRET | Secret for JWT signing | (required) |
| JWT_EXPIRE | Token expiry | 7d |
| FRONTEND_URL | Frontend URL for CORS | http://localhost:5173 |
