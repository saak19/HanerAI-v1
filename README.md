# HanerAI

Smart scheduling — public profile pages, booking flows, and iFrame embeds.

## Project Structure

```
hanerai/
├── database/          # PostgreSQL schema & seed data
│   └── schema.sql
├── backend/           # Node.js + Express REST API
│   ├── src/
│   │   ├── index.ts
│   │   ├── db/client.ts
│   │   ├── routes/
│   │   │   ├── profile.ts
│   │   │   ├── availability.ts
│   │   │   └── bookings.ts
│   │   └── types/index.ts
│   ├── package.json
│   └── .env.example
└── frontend/          # Next.js 14 (App Router) + Tailwind CSS
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx
    │   │   ├── page.tsx
    │   │   └── profile/[username]/
    │   │       ├── page.tsx        → /@username
    │   │       ├── book/page.tsx   → /@username/book
    │   │       └── embed/page.tsx  → /@username/embed
    │   ├── components/
    │   │   ├── ProfileCard.tsx
    │   │   ├── TimeSlotPicker.tsx
    │   │   └── BookingForm.tsx
    │   └── lib/api.ts
    ├── next.config.ts
    └── .env.local.example
```

## API Endpoints

| Method | Path                          | Description              |
|--------|-------------------------------|--------------------------|
| GET    | `/api/profile/:username`      | Fetch user profile       |
| GET    | `/api/availability/:userId`   | Fetch availability slots |
| POST   | `/api/bookings`               | Create a booking         |
| GET    | `/health`                     | Health check             |

### POST `/api/bookings` body

```json
{
  "username": "johndoe",
  "visitor_name": "Jane Smith",
  "visitor_email": "jane@example.com",
  "date": "2026-04-25",
  "time": "10:00 AM"
}
```

## URL Routes (Frontend)

| URL                    | Description                          |
|------------------------|--------------------------------------|
| `/`                    | Home / landing page                  |
| `/@:username`          | Public profile (SSR, SEO-ready)      |
| `/@:username/book`     | Booking flow (no sign-up required)   |
| `/@:username/embed`    | Minimal iFrame embed                 |

### Embedding a profile

```html
<iframe
  src="https://yourdomain.com/@johndoe/embed"
  width="300"
  height="300"
  frameborder="0"
  style="border-radius: 16px;"
></iframe>
```

---

## Setup

### 1. Database (PostgreSQL)

1. Create the database:
   ```bash
   createdb hanerai
   ```

2. Apply the schema (includes sample data for `@johndoe`):
   ```bash
   psql hanerai < database/schema.sql
   ```

---

### 2. Backend

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Copy and configure environment variables:
   ```bash
   cp .env.example .env
   # Edit .env — set DATABASE_URL to your connection string
   ```

   ```env
   DATABASE_URL=postgresql://postgres:password@localhost:5432/hanerai
   PORT=3001
   CORS_ORIGIN=http://localhost:3000
   ```

3. Start development server:
   ```bash
   npm run dev
   ```

   The API will be available at `http://localhost:3001`.

4. Build for production:
   ```bash
   npm run build
   npm start
   ```

---

### 3. Frontend

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```

2. Copy and configure environment variables:
   ```bash
   cp .env.local.example .env.local
   # Edit .env.local — point to your backend
   ```

   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3001
   ```

3. Start development server:
   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`. Try `http://localhost:3000/@johndoe`.

4. Build for production:
   ```bash
   npm run build
   npm start
   ```

---

## Running All Three Together

Open three terminals:

```bash
# Terminal 1 — backend
cd hanerai/backend && npm run dev

# Terminal 2 — frontend
cd hanerai/frontend && npm run dev

# Terminal 3 — (optional) psql to inspect data
psql hanerai
```

---

## Tech Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | Next.js 14, TypeScript, Tailwind CSS|
| Backend   | Node.js, Express, TypeScript        |
| Database  | PostgreSQL, `pg` driver             |
| Styling   | Tailwind CSS, mobile-first          |
| Rendering | SSR (profile page), CSR (book page) |
