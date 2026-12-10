# TravelMap India

An interactive India travel map, personal journal, memories gallery, analytics dashboard, and MERN authentication foundation built with React, Vite, Tailwind CSS, Leaflet, Express.js, and MongoDB.

---

## Architecture Overview

- **Frontend (`src/`):** React.js (JavaScript), Vite, Tailwind CSS, React Router DOM, Leaflet.js + OpenStreetMap.
  - Current travel locations, memory metadata (`travelMapMemories`), photo blobs (`IndexedDB`), demo subscription state (`travelMapPremiumSubscription`), and demo payment history (`travelMapPaymentHistory`) remain client-local in browser storage until full backend sync is enabled in a later step.
  - [src/services/api.js](src/services/api.js) provides a centralized HTTP client configured via `VITE_API_BASE_URL` (with `credentials: 'include'` and CSRF header support) for `/api/auth`, `/api/assistant/chat`, and `/api/memories`.
  - [src/context/AuthContext.jsx](src/context/AuthContext.jsx) and [src/components/ProtectedRoute.jsx](src/components/ProtectedRoute.jsx) manage authenticated session state without storing JWTs in `LocalStorage`.
- **Backend (`server/`):** Separate Node.js + Express.js + Mongoose foundation:
  - `server/config/db.js` — MongoDB connection manager using `MONGODB_URI`
  - `server/models/User.js` — User schema with email validation, unique email index, and bcrypt password hashing
  - `server/models/Memory.js` — Mongoose schema for user-owned memory metadata (`userId`)
  - `server/services/aiService.js` — Isolated AI provider integration with request timeouts and structured JSON responses
  - `server/controllers/` & `server/routes/` — Health check, JWT authentication (`/api/auth/*`), AI assistant endpoint, and user-scoped Memory CRUD APIs
  - `server/middleware/` — JWT + HttpOnly cookie authentication, CSRF protection, request validation, payload caps (`100kb`), and centralized error handling

---

## Environment Configuration

### 1. Frontend (`.env.example`)
Copy `.env.example` to `.env` in the project root if overriding the backend URL:

```env
VITE_API_BASE_URL=http://localhost:5000
```

> **Note:** Never store `JWT_SECRET`, AI API keys, or database credentials in `VITE_*` variables, as Vite bundles `VITE_*` variables into client-side JavaScript.

### 2. Backend (`server/.env.example`)
Copy `server/.env.example` to `server/.env` and fill in your credentials:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/travelmap_india
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
AI_API_KEY=
AI_MODEL=gpt-4o-mini
AI_API_BASE_URL=https://api.openai.com/v1
AI_TIMEOUT_MS=15000
FRONTEND_URL=http://localhost:5173,http://127.0.0.1:5173
```

Generate a strong `JWT_SECRET` locally with Node.js:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## MongoDB Setup

1. **Local MongoDB:** Start MongoDB locally and set `MONGODB_URI=mongodb://127.0.0.1:27017/travelmap_india` in `server/.env`.
2. **MongoDB Atlas:** Create a cluster, allow your IP in Network Access, and paste your SRV connection string into `MONGODB_URI`.
3. If `MONGODB_URI` is omitted or unreachable, the server starts in degraded DB mode, reports `database.connected: false` on `GET /api/health`, and returns `503 DATABASE_UNAVAILABLE` on `/api/auth` (register/login/me) and `/api/memories` routes.

---

## Authentication & Authorization

### How Authentication Works
- Passwords are never stored in plain text; `server/models/User.js` hashes passwords with `bcryptjs` (salt rounds: 12) and excludes `password` from queries and JSON serialization.
- `POST /api/auth/register` and `POST /api/auth/login` sign an HS256 JWT (`JWT_SECRET`, `JWT_EXPIRES_IN`) containing the user's `sub`, `email`, and `name`.
- For browser sessions, the server sets an `HttpOnly`, `SameSite=Lax` cookie (`travelmap_token`; `Secure` in production) and a double-submit CSRF cookie (`travelmap_csrf`), and the React frontend never stores tokens in `LocalStorage`.
- State-changing requests authenticated via cookies (`POST`, `PUT`, `DELETE`) require a matching `X-CSRF-Token` header.
- API clients may also send `Authorization: Bearer <token>` headers directly.

### How Protected Endpoints Work
- `server/middleware/authMiddleware.js` (`requireAuth`) validates the JWT from either the `Authorization: Bearer` header or the `travelmap_token` cookie, checks expiration, and attaches `req.userId` and `req.user`. Missing, malformed, expired, or invalid tokens receive `401`.
- All `/api/memories` routes require `requireAuth` and `verifyCsrfForCookieAuth`:
  - `POST /api/memories` assigns `userId: req.userId` from the verified token and ignores any client-supplied owner ID.
  - `GET /api/memories` returns only records where `userId === req.userId`.
  - `GET /api/memories/:id`, `PUT /api/memories/:id`, and `DELETE /api/memories/:id` return `403 FORBIDDEN` if the record belongs to another user.

### Creating a Test User
1. Ensure MongoDB is running and `server/.env` has `MONGODB_URI` and `JWT_SECRET` set.
2. Start the backend and frontend, then open `/register` in your browser and submit Name, Email, and Password (8+ characters), **or** register via API:
   ```bash
   curl -X POST http://localhost:5000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"name":"Aarav Sharma","email":"aarav@example.com","password":"Password123!"}'
   ```

---

## AI Provider Configuration

- Configure `AI_API_KEY`, `AI_MODEL`, and `AI_API_BASE_URL` (any OpenAI-compatible Chat Completions endpoint) in `server/.env`.
- If `AI_API_KEY` is not set, `POST /api/assistant/chat` returns `503 AI_NOT_CONFIGURED` so the frontend continues using the rule-based demo assistant as a fallback.
- `/api/assistant/chat` only reads the sanitized `memoryContext` supplied in the request body; the server does not access browser `LocalStorage` or `IndexedDB`.

---

## Running Frontend and Backend Separately

### Run Frontend
From the repository root:
```bash
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### Run Backend
From the `server` directory:
```bash
cd server
npm install
npm run dev
```
Backend runs at `http://localhost:5000` (or the `PORT` configured in `server/.env`).

---

## Available API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Reports server, MongoDB connection, and AI configuration status |
| `POST` | `/api/auth/register` | Public | Validates input, hashes password, creates user, sets auth cookies & returns JWT |
| `POST` | `/api/auth/login` | Public | Verifies credentials, sets auth cookies & returns JWT |
| `GET` | `/api/auth/me` | Protected | Returns currently authenticated user profile |
| `POST` | `/api/auth/logout` | Cookie/Public | Clears auth and CSRF cookies |
| `POST` | `/api/assistant/chat` | Public | Validates `{ message, memoryContext }` and queries `aiService.js` |
| `GET` | `/api/memories` | Protected | Lists authenticated user's memory records from MongoDB |
| `GET` | `/api/memories/:id` | Protected | Fetches a single memory owned by the authenticated user |
| `POST` | `/api/memories` | Protected | Validates and creates a memory record owned by `req.userId` |
| `PUT` | `/api/memories/:id` | Protected | Validates and updates a memory record owned by `req.userId` |
| `DELETE` | `/api/memories/:id` | Protected | Deletes a memory record owned by `req.userId` |

---

## Security Notes

- Keep `.env` and `server/.env` out of version control (`.gitignore` excludes both).
- Never place `JWT_SECRET`, `AI_API_KEY`, or `MONGODB_URI` in frontend files or `VITE_*` variables.
- CORS restricts browser requests to origins configured in `FRONTEND_URL` with `credentials: true`.
- JSON body size (`100kb`), chat message length (`1000` chars), and `memoryContext` count (`50` items) are bounded server-side.
- TravelMap Plus checkout and payment history remain frontend-only demo simulations with no real payment gateway connected.
