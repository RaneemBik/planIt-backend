# PlanIt Backend API

REST API for **PlanIt**, an AI-powered event planning platform. Built with Node.js, Express and MongoDB (Mongoose), written in JavaScript.

## Features

- **Authentication:** email and password registration with a 6-digit email verification code, JWT login, Google OAuth 2.0 (server-side ID token verification), forgot and reset password, change password, profile update.
- **Events:** create, update and delete events with an auto-generated checklist, plus live statistics. Every query is scoped to the logged-in user (ownership-based authorization).
- **Guests and RSVP:** single and bulk guest add, CSV import, WhatsApp invite links, a public RSVP page, QR code generation and QR check-in with live check-in stats.
- **Planning tools:** checklist, expenses, guest groups, seating tables with auto-assign, timeline with reordering, notifications, image uploads.
- **AI features (via OpenRouter):** event analysis with risk detection, budget suggestions, checklist suggestions and an event-aware chat assistant.
- **Subscriptions:** monthly, yearly and lifetime premium plans with cancel-at-period-end, automatic expiry and confirmation emails. Payments are simulated (see Known limitations).

## Tech Stack

Node.js, Express 4, MongoDB with Mongoose 8, JWT, bcryptjs, google-auth-library, Multer, csv-parser, Nodemailer, Jest and Supertest, Postman.

## Getting Started

```bash
npm install
cp .env.example .env     # then fill in your values
npm run dev              # development with auto-reload
npm start                # production
```

The API runs on `http://localhost:5000`. For a quick demo without installing MongoDB, set `USE_IN_MEMORY_DB=true` and `SEED_DB=true` in `.env`.

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Server port (default 5000) |
| `NODE_ENV` | `development` or `production` |
| `MONGO_URI` | MongoDB connection string |
| `USE_IN_MEMORY_DB`, `SEED_DB` | Run with an in-memory database and sample data |
| `JWT_SECRET`, `JWT_EXPIRE` | JWT signing secret and expiry (default 7d) |
| `FRONTEND_URL`, `BACKEND_URL` | Used for CORS and links in emails |
| `OPENROUTER_API_KEY` | API key for the AI features |
| `OPENROUTER_MODEL` | Model to use (default `openrouter/auto`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth login |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Email sending |

## API Overview

Base path: `/api`. Protected routes expect `Authorization: Bearer <token>`.

| Area | Routes |
|---|---|
| Auth | `POST /auth/send-verify-code`, `/register`, `/login`, `/forgot-password`, `/reset-password`; `GET /auth/me`, `/auth/google`, `/auth/google/callback`; `PUT /auth/change-password`, `/profile` |
| Events | CRUD on `/events`, `GET /events/:id/stats` |
| Guests | `POST /guests`, `/guests/bulk`, `/guests/import-csv`; `GET /guests/:eventId`, `/guests/:eventId/whatsapp/:guestId`; `DELETE /guests/:id` |
| RSVP | Public: `GET` and `POST /rsvp/:guestId`. Protected: `POST /rsvp/checkin/:guestId`, `/rsvp/checkin-token/:token`; `GET /rsvp/qr/:guestId`, `/rsvp/event/:eventId/checkin-stats` |
| Checklist, Expenses | CRUD on `/checklist`, `/expenses` |
| Groups, Seating, Timeline | CRUD on `/groups`, `/seating` (plus `auto-assign` and `reset`), `/timeline` (plus reorder) |
| Notifications | `GET /notifications`, `PUT /notifications/read-all`, `/:id/read`, `DELETE /:id` |
| Uploads | `POST /uploads/event-image`, `/uploads/profile-image` |
| AI | `GET /ai/cached/:eventId` (free), `GET /ai/analyze/:eventId` (uses a credit), `POST /ai/analyze`, `/ai/budget-suggestions`, `/ai/chat`; `GET /ai/checklist-suggestions/:eventId` |
| Billing | `POST /billing/checkout`, `/billing/cancel`; `GET /billing/status` |

A Postman collection is in `tests/postman/`.

## How the AI Works

- AI calls go through **OpenRouter**, so the model can be changed with `OPENROUTER_MODEL` without code changes.
- Each prompt includes the event's real data (guests, checklist, expenses) and a **location-aware context**, so budgets and prices reflect the event's country instead of defaulting to US prices.
- Prompts request strict JSON, and the response is cleaned and parsed before it is returned.
- **Credits:** free users have a limited number of AI credits (15 by default), premium users are unlimited. The limit is checked before the AI call and the credit is deducted only after a successful response. The last analysis is cached on the event, so reading it again is free.

## Testing

```bash
npm test            # all tests
npm run test:unit   # unit tests (CSV and phone utilities)
npm run test:int    # integration tests (auth, events, guests, AI) with Supertest
```

## Known Limitations and Roadmap

- **Payments are simulated.** The checkout flow validates test card digits but does not charge anything. Next step: Stripe Checkout with a webhook that confirms payment before upgrading a user.
- **Credit deduction is not atomic.** Two simultaneous AI requests can pass the same check. Planned fix: a single conditional atomic update.
- **AI calls have no timeout, retry or output schema validation.** Planned: timeouts, retries with backoff and JSON schema validation.
- **No rate limiting or security headers yet.** Planned: `express-rate-limit` and `helmet`.