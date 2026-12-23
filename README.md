# RentalRooms — Next.js Platform

A clean, minimal, international **Rental Rooms** web application built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, and **Prisma**, ready to connect with a future **Android / iOS mobile app** via its versioned REST API (`/api/v1/*`).

---

## Quick Start

```bash
# 1. Install dependencies (already done if cloned/generated here)
npm install

# 2. Generate Prisma client, push schema (SQLite), and seed demo data
npm run db:setup

# 3. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Demo Accounts

| Role | Email | Password | Login Path |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@gmail.com` | `Admin@123` | `/admin/login` (or `/login`) |
| **Owner** | `owner@gmail.com` | `Admin@123` | `/login` |
| **User** | `user@gmail.com` | `Admin@123` | `/login` |

*Note: The seeded User account already has **1 active property** and **1 rented/disabled property** in its Wishlist so you can immediately see the **Inactive in Wishlist** feature.*

---

## Key Features Implemented

- **Strict Login Gate:** Guests can browse the Landing Page and basic teaser previews only. Clicking any property detail page (`/properties/[id]`), full search (`/search`), or wishlist redirects to Login first and sends them back after login.
- **Simple + Google Login:** Email/Password signup & login (with bcrypt password hashing) plus Google Sign-In ready (`GOOGLE_CLIENT_ID` & `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env`).
- **Payload & Response Encryption (AES-256-GCM):**
  - All API JSON payloads and responses sent through `apiFetch` / `/api/v1/*` are encrypted on the wire as `{ encrypted: true, v: 1, iv, data }`.
  - **Database stores normal readable data** — **ONLY passwords are hashed** with bcrypt.
  - Controlled via `API_ENCRYPTION_ENABLED` / `NEXT_PUBLIC_API_ENCRYPTION_ENABLED` in `.env`.
  - *Production note:* Always use HTTPS/TLS. For public mobile/web apps, pair TLS 1.3 with per-session key exchange (ECDH) rather than a static shared browser key.
- **Wishlist (Max 20 Properties) + Sold-Out / Disabled State:**
  - Users can save up to **20 properties** (`WISHLIST_MAX_LIMIT = 20`). Attempting a 21st returns a friendly error (`WISHLIST_LIMIT_REACHED`).
  - When an Owner clicks **Mark Sold Out** or **Disable**, the property disappears from active search and **automatically turns `Inactive` inside any user's Wishlist** (with a clear badge and one-click **Clear Inactive** button).
- **Easy 6-Step Owner Property Form:**
  - Property Type (`Single Room`, `Single Room with Kitchen`, `1/2/3/4+ BHK`, `Studio`, `PG/Hostel`, `Full House`)
  - Area (`sqft`, with `sqm` display toggle)
  - Bathroom (`Attached`/`Private`/`Shared`), Kitchen (`Private`/`Shared`/`None`), Shared Area (multi-select)
  - Parking Space & Type (`Bike`, `Car`, `Both`, `EV`, `Cycle`, `Covered`/`Open`, free/paid)
  - Rent, Currency (`INR`, `USD`, `EUR`, `GBP`, `AED`), Billing Cycle, Deposit, Negotiable
  - **Multiple Additional Costs** (add/remove unlimited rows: Electricity, Water, Gas, Wi-Fi, Maintenance, Parking, or custom)
  - **Available For** (`Family`, `Couple`, `Married`, `Unmarried`, `Only Boys`, `Only Girls`, `Students`, `Working`, `Anyone`)
  - Amenities & **Property Restrictions** (select existing presets **OR create new custom ones**)
  - Multi-image upload (or URL paste), cover selection, Google Maps preview & GPS capture
  - Future **"Show on Top / Featured Listing"** fields prepared in DB, API & UI
- **Light & Dark Theme:** Toggle in navbar and profile (remembers choice).
- **Multi-Language Ready (i18n):** Translation system with **English**, **Hindi (`हिन्दी`)**, and **Español** ready in `src/lib/i18n.ts`.
- **Mobile-App-Ready REST API (`/api/v1/*`):** Accepts both HTTP-only cookies (Web) and `Authorization: Bearer <token>` (Mobile Apps).

---

## Switching to PostgreSQL in Production

1. Open `prisma/schema.prisma` and change `provider = "sqlite"` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `.env` to your PostgreSQL connection string.
3. Run `npm run db:setup`.
4. Update `JWT_SECRET` and `API_PAYLOAD_ENCRYPTION_KEY` to strong random secrets.
