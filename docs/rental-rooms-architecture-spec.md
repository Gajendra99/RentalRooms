# Rental Rooms Platform — Simple & Complete Product Guide

> This guide is written in plain, easy-to-understand language. It covers **what the website does**, **every menu and screen**, **step-by-step user flows**, **what to enter when adding or searching a room**, **design rules (Light/Dark & Multi-language)**, and a **Mobile-App-Ready API list**.

---

## 1. Platform Overview

A clean, minimal, international **Rental Rooms Website** built with **Next.js**, designed so that:
- Anyone can easily use it without confusion (simple step-by-step screens).
- Both **Web** and a **Future Mobile App (Android / iOS)** can connect to the same **API**.
- **Light & Dark Theme** works smoothly across every page.
- **Multi-Language Support** can be added easily (e.g., English, Hindi, Spanish, Arabic, French, etc.).
- **Three User Types** exist: **User (Room Seeker)**, **Owner (Property Lister)**, and **Admin (Platform Manager)**.

### Who Can Access What? (Login-First Rule)

> **Strict Privacy Rule:** Without logging in, **nobody can view full property details** (full description, exact location/map pin, all photos, utility breakdown, owner info, or wishlist).

| Page / Action | Without Login (Guest) | After Login (User) | Owner | Admin |
| :--- | :---: | :---: | :---: | :---: |
| **Landing Page** (Hero, How it works, Highlights) | Yes | Yes | Yes | Yes |
| **Search Preview** (Basic teaser cards: photo, city, starting price) | Preview only | Full search & filters | Full search | Full search |
| **Open Any Property Detail Page** | **Redirects to Login** | Yes (Full details) | Yes | Yes |
| **See Exact Map Location, All Photos & Costs** | **No** | Yes | Yes | Yes |
| **Contact Owner / Request Visit** | **No** | Yes | Receive requests | View all |
| **Save to Wishlist (Max 20 properties)** | **No** | Yes | Optional / Own account | View stats |
| **Add / Edit / Pause Properties** | No | No | Yes (Own only) | Yes (All) |
| **View All Users, Owners & Manage Platform** | No | No | No | Yes |

*Smooth UX:* When a guest clicks a room on the Landing Page or Search Preview, they are taken to the **Login screen**. As soon as they log in (with Email or Google), they are **automatically redirected right back to that exact room**.

---

## 2. Design, Theme & Language Standards

### Clean & Minimal UI Rules
- Lots of white/dark breathing space — no cluttered banners or popups.
- Clear rounded cards with only the most useful info: Cover Photo, Title, Rent + Currency, Area (`sqft`), Location, Room Type, and Heart icon (Wishlist).
- One clear action button per section (e.g., **Search**, **Save**, **Next Step**, **Contact Owner**).
- Mobile-first layout: looks and works great on phones, tablets, and laptops.
- Friendly empty states (e.g., *"No rooms match your filters — try expanding distance or clearing 1 filter"*).

### Light & Dark Theme
- A simple **Sun / Moon toggle** in the top navigation bar (and inside Profile settings).
- Three options: **Light**, **Dark**, or **System Default**.
- User's theme choice is remembered automatically on their next visit.
- Maps, forms, dropdowns, modals, and photo viewers all adapt cleanly to Dark Mode.

### Multi-Language Ready (International Product)
- A **Language Selector** (e.g., `EN ▾`) placed in the top bar and footer.
- All buttons, menus, form labels, errors, and emails are stored in translation files (not hardcoded in screens) so new languages can be added anytime without rewriting pages.
- **Currency Selector** works separately from Language (for example, a user browsing in English can view prices in `INR`, `USD`, `EUR`, `GBP`, `AED`, etc.).
- **Area Unit Switch:** Displays `sqft` by default, with an optional switch to `sqm`.
- **Right-to-Left (RTL) Ready:** Layout supports languages like Arabic or Hebrew later.
- Standard international date formats (e.g., `23 Dec 2026`).

---

## 3. All Menus & Navigation Structure

### A. Guest Menu (Before Login)
**Top Header:**
- Logo (goes to Home `/`)
- `Home`
- `Search Rooms` (preview)
- `How It Works`
- `List Your Property` (opens Owner Login/Signup)
- Controls: **Language (`EN`)** | **Theme (Light/Dark)** | **`Login`** | **`Sign Up`**

**Footer:**
- About Us | Contact & Support | Privacy Policy | Terms of Service | Safety Tips | Language | Currency

### B. User (Room Seeker) Menu (After Login)
**Top Header:**
- Logo
- `Search Rooms`
- `Wishlist (X/20)` — shows current saved count
- `My Inquiries` — track contacted owners & visit requests
- `Compare` — compare up to 3–4 saved rooms side by side (optional helper)
- Controls: **Language** | **Currency** | **Theme** | **Profile Avatar Menu** ▾
  - *My Profile*
  - *Preferences (Default city, currency, language, theme)*
  - *Help / Support*
  - *Logout*

### C. Owner (Property Lister) Menu (After Login)
**Left Sidebar (Desktop) / Bottom Nav (Mobile):**
- `Dashboard` — quick stats (active rooms, views, inquiries)
- `My Properties` — list of all added rooms with status (`Draft`, `Pending`, `Live`, `Paused`, `Rented`)
- `+ Add New Property` — highlighted button to open the easy step form
- `Inquiries & Visits` — messages and visit requests from users
- `Promotions (Coming Soon)` — future **"Show on Top"** paid boost menu
- `Profile & Verification` — owner details, contact info, verification status
- `Settings` — Language, Currency, Theme
- `Logout`

### D. Admin Menu (Admin Login Only)
**Left Sidebar:**
- `Dashboard` — total users, owners, properties, pending approvals, inquiries, reports
- `Owners` — view all registered owners, their properties, verify or suspend accounts
- `Users` — view all registered users, saved/inquiry activity, suspend or ban accounts
- `Properties` — review all listings, approve/reject new ones, edit or remove
- `Restrictions & Master Lists` — manage default dropdown options:
  - Property Types
  - Amenities
  - Additional Cost Types (Electricity, Water, Gas, etc.)
  - Default Property Restrictions (plus review custom restrictions owners created)
  - Supported Currencies & Languages
- `Featured / Top Listings (Future)` — manage paid "Show on Top" boosted listings & pricing plans
- `Inquiries & Reports` — check user complaints/reported rooms (fake, scam, wrong price, already rented)
- `Activity Logs` — history of important admin actions
- `Settings` — platform controls (auto-approve vs manual approval, max wishlist = `20`, max photos)
- `Logout`

---

## 4. Easy Step-by-Step User Flows

### Flow 1: Sign Up & Login (Simple + Google)
Both Users and Owners get a clean, clutter-free login screen:
1. Click **`Login`** or **`Sign Up`**.
2. Choose account type during Sign Up:
   - **I am looking for a room** (`User`)
   - **I want to list a property** (`Owner`)
3. Pick **one of two easy login methods**:
   - **Continue with Google** (1-click Google Sign-In — fastest!)
   - **Email & Password** (Enter Name, Email, Password → click Create Account / Sign In)
4. Optional quick features: *Show/Hide Password*, *Forgot Password?*, *Remember Me*.
5. **Admin Login** has its own private page (`/admin/login`) — no public signup button for Admin.

```mermaid
flowchart LR
    G["Guest Visits Landing / Search"] --> C["Clicks Any Room or Filter Details"]
    C --> L["Login Page (Email or Google)"]
    L -->|User| R["Returns to Selected Room Details"]
    L -->|Owner| O["Owner Dashboard"]
    L -->|Admin| A["Admin Dashboard"]
```

---

### Flow 2: Landing Page Sections (What Visitors See First)
1. **Clean Navigation Bar** (Logo, Search, Language, Theme, Login, Sign Up).
2. **Hero Section:**
   - Short headline: *"Find your next rental room, effortlessly."*
   - Big clean **Location Search Bar** + Room Type selector + **Search** button.
   - Note: *"Sign in to view full details, exact location & contact owners."*
3. **Popular Room Types (Clickable Icons):** Single Room, Room with Kitchen, 1 BHK, 2 BHK, 3 BHK, Shared Room, Full House.
4. **Featured Preview Strip (Teaser Cards):** Shows a clean preview of a few rooms (cover photo, city/area, price, sqft). Clicking opens Login first, then goes to the room.
5. **How It Works (3 Simple Steps):**
   - `1. Create a Free Account` (Email or Google)
   - `2. Search with Smart Filters` (Location, Budget, Rules, Parking)
   - `3. Save & Contact Owner` (Wishlist up to 20, request a visit)
6. **For Property Owners Callout:** *"Have a room to rent? List it in 5 easy steps."* → Button: **List Your Property**.
7. **Minimal Footer** (About, Support, Privacy, Terms, Language, Currency).

---

### Flow 3: How Users Search & Filter Rooms (Step-by-Step)
1. Go to **`Search Rooms`** (or type a location on the Landing Page).
2. **Step 1 — Pick Location:**
   - Type a city, area, landmark, or zip code (Google Maps autocomplete suggestions).
   - Or click **"Use My Current Location"**.
   - Choose search distance: `1 km`, `3 km`, `5 km`, `10 km`, `25 km` (or move the map).
3. **Step 2 — Use Easy Filters** (Left panel on desktop / Clean **Filters** button on mobile):
   - **Budget & Price:** Min / Max Rent + Currency selector + Toggle *"Include fixed extra costs"* + Max Deposit + Negotiable only.
   - **Property Type:** Single Room, Single Room with Kitchen, Studio, 1 BHK, 2 BHK, 3 BHK, 4+ BHK, Shared Room/Bed, PG/Hostel, Full House/Villa.
   - **Area (`sqft`):** Min / Max sqft (with optional `sqm` toggle).
   - **Bathroom & Kitchen:**
     - Bathroom: Attached / Private / Shared / Any
     - Kitchen: Private/Attached / Shared / None / Any
   - **Shared Area:** Has shared living/terrace/balcony/laundry area (`Yes / No`).
   - **Available For:** Couple, Married Couple, Unmarried Couple, Family, Only Boys / Men, Only Girls / Women, Students, Working Professionals, Anyone.
   - **Parking:** Needs Parking (`Yes / No`), Type (`Bike`, `Car`, `Both`, `Cycle`, `EV`), Covered/Open, Free/Paid.
   - **Amenities:** Checkboxes (Wi-Fi, AC, Bed, Wardrobe, Fridge, Washing Machine, Geyser, Power Backup, Lift, CCTV, Gym, RO Water, etc.).
   - **Additional Costs Included:** Checkboxes like *Electricity Included*, *Water Included*, *Gas Included*, *Wi-Fi Included*, *Maintenance Included*.
   - **Restrictions / Rules Match:** Filter out strict rules if needed (e.g., *Pets Allowed*, *Smoking Allowed*, *No Curfew*, *Guests Allowed*, *Non-Veg Cooking Allowed*).
   - **Extra Helpful Filters:** Furnishing (Unfurnished / Semi / Fully), Available Immediately or pick Move-in Date, Floor Preference, Verified Owner Only.
4. **Step 3 — Sort & View:**
   - Sort by: **Featured / Top Picks** *(future paid boost)*, **Newest First**, **Price: Low to High**, **Price: High to Low**, **Total Cost: Low to High**, **Area: Largest First**, **Nearest Distance**.
   - Switch between **List View** and **Map View** (or **Split View** on large screens).
5. **Step 4 — Open Room Details (Login Required):**
   - View full photo gallery, all costs breakdown (rent + every extra charge), exact/approx Google Map location, shared area info, parking info, all rules/restrictions, and owner details.
   - Click **Save to Wishlist (Heart)** — up to **20 properties**.
   - Click **Contact Owner / Request Visit** to send a quick message with preferred move-in date & visit time.

---

### Flow 4: Wishlist (Save Up to 20 Properties)
- Users can click the **Heart icon** on any room card or detail page to save it.
- Menu clearly shows **`Wishlist (12/20)`**.
- Inside `/user/wishlist`:
  - Clean grid of all saved rooms with status badge (*Available*, *Rented*, *Paused* so users know immediately if a room is gone).
  - One-click **Remove** button or **Clear Rented Rooms**.
  - Quick **Compare Selected** button (side-by-side table of price, extra costs, sqft, parking, rules).
- **When reaching 20/20:** If the user tries to save a 21st property, a friendly message appears:
  > *"Your wishlist is full (20/20). Please remove a saved property to add a new one."* (with a quick **Go to Wishlist** button).

---

### Flow 5: Owner — How to Add a Property (Simple 6-Step Form)

Every step saves automatically as a **Draft**, so the owner never loses progress!

| Step | Section Name | What the Owner Enters | Required? |
| :--- | :--- | :--- | :---: |
| **Step 1** | **Basic Info & Type** | **Property Title**, short description, **Property Type** (`Single Room`, `Single Room with Kitchen`, `Studio`, `1 BHK`, `2 BHK`, `3 BHK`, `4+ BHK`, `Shared Room`, `PG/Hostel`, `Full House/Villa`), **Area (`sqft` / `sqm`)**, **Furnishing** (`Unfurnished`, `Semi`, `Fully`), **Floor / Total Floors**, **Max Occupants**, **Available From Date**. | Yes |
| **Step 2** | **Rooms, Shared Area & Parking** | **Bathroom Type** (`Attached/Private`, `Shared`), **Kitchen Type** (`Attached/Private`, `Shared`, `None`), **Shared Area** (`Yes/No` + select/write details: Living room, Terrace, Balcony, Dining, Laundry, Garden), **Parking Space** (`Yes/No` → choose **Type**: `Bike`, `Car`, `Both`, `Cycle`, `EV` → `Covered/Open`, `Free/Paid`, number of spots). | Yes |
| **Step 3** | **Price & Additional Costs** | **Rent Amount**, **Currency** (`INR`, `USD`, `EUR`, etc.), **Billing Cycle** (`Monthly`, `Weekly`, `Daily`), **Security Deposit**, **Negotiable** (`Yes/No`). **+ Add Additional Cost** button (add as many rows as needed): Electricity, Water, Gas, Wi-Fi, Maintenance, Parking Fee, Garbage, Meals, AC Charge, or **Custom Name**. For each cost, choose: `Included in Rent`, `Fixed Amount`, `Per Unit / Metered` (e.g., per kWh), or `Actual Bill`, plus optional note. System shows the **Estimated Total Monthly Cost** automatically. | Yes (Rent) / Optional (Extra costs) |
| **Step 4** | **Who Can Stay, Amenities & Restrictions** | **Available For** (multi-select: `Anyone`, `Family`, `Couple`, `Married Couple`, `Unmarried Couple`, `Only Boys/Men`, `Only Girls/Women`, `Students`, `Working Professionals`). **Amenities** (pick from clean grouped list: Wi-Fi, AC, Fan, Bed, Wardrobe, Desk, Fridge, Stove, Microwave, Washing Machine, Water Purifier, Geyser, Lift, Power Backup, CCTV, Security, Gym, etc.). **Property Restrictions / Rules:** Select from **existing checkboxes** (`No Smoking`, `No Pets`, `No Alcohol`, `No Loud Music`, `No Overnight Guests`, `Gate Curfew Time`, `Veg Only`, `No Drilling`, etc.) **AND click `+ Add Custom Restriction`** to type any new rule specific to their property! | Yes (Available For) / Optional (Others) |
| **Step 5** | **Photos & Location** | **Upload Images:** Drag & drop multiple photos (e.g., 3–15 photos), reorder them, pick the **Cover Photo**, add optional room labels (`Bedroom`, `Kitchen`, `Bathroom`, `Parking`, `Balcony`, `Exterior`) + optional video link. **Location on Google Map:** Type address in search bar or click **"Use My Current Location"** or drag the pin on the map. Address, Locality, City, State, Country & Postal Code auto-fill. Optional toggle: *Show approximate area until inquiry is accepted*. | Yes (Min 1 photo + Map pin) |
| **Step 6** | **Preview & Publish** | Clean preview of how the room will look to users. Future promo box: *"Promote / Show on Top of Search (Coming Soon)"*. Buttons: **Save as Draft** or **Publish Property** (goes Live or goes to Admin Approval depending on settings). | Yes |

**Smart Owner Shortcuts:**
- **Duplicate Property:** If an owner has 5 similar rooms in the same building, they can duplicate one listing and only change the room title, floor, rent, and photos!
- **Quick Status Switch:** One click to mark a room **`Rented`** or **`Paused`** so they stop getting unwanted messages.

---

### Flow 6: Admin — Daily Management Steps
1. **Check Dashboard:** See today's new users, new owners, pending properties, and any open reports.
2. **Review New Properties** (if manual approval is turned ON):
   - Open property → check photos, rent, costs, map pin, rules.
   - Click **Approve** (goes live immediately) OR **Reject** (pick/type reason — owner gets notified to fix and resubmit).
3. **Manage Owners & Users:**
   - Search by name, email, or phone.
   - View full profile, joined date, and list of properties (for owners) or inquiries/wishlist count (for users).
   - Actions: **Verify Owner** (adds a trusted badge), **Suspend**, or **Reactivate**.
4. **Manage Master Lists (Dropdown Options):**
   - Add/edit/hide Property Types, Amenities, Additional Cost Types, Default Restrictions, Currencies, and Languages.
   - Approve popular custom restrictions created by owners so they appear in the default list for everyone later.
5. **Handle Reports:** Review flagged listings (scam, fake photos, wrong price, already rented) and resolve/hide them.
6. **Future: Manage "Show on Top" Promotions:** Set boost plans (e.g., 7 days / 30 days), prices, and see which owners purchased top placement.

---

## 5. Future Feature: "Show on Top" (Featured Property Boost)

We will prepare the database, UI badge, and API fields **right now** (hidden or labeled *"Coming Soon"* until payments are enabled), so adding monetization later is effortless:

- **How it will work later:**
  - Owner clicks **"Boost / Show on Top"** on any live property.
  - Selects a plan (e.g., *7 Days*, *15 Days*, *30 Days* Top Placement).
  - Pays online (Stripe / Razorpay / PayPal).
  - Property automatically receives a subtle **`Featured`** badge and appears at the **top of matching search results** (still filtered by the user's location and criteria so results stay relevant).
  - When the boost expires, it automatically drops back to normal ranking.
- **Fields prepared now:** `isFeatured` (yes/no), `featuredUntil` (expiry date/time), `featuredPlanId` (future payment link).

---

## 6. Important Things You May Have Missed (Recommended Additions)

Here are practical details most rental websites need so users and owners don't get frustrated:

| Missed Item | Why It Matters | Simple Solution |
| :--- | :--- | :--- |
| **Furnishing Status** | Users strongly filter by *Unfurnished / Semi / Fully Furnished* | Add 3-option selector in Step 1 & Search Filters |
| **Availability Date & Stay Terms** | Avoid wasted calls for rooms not free yet or too short-term | Add *Available From*, *Minimum Stay (months)*, and *Notice Period* |
| **Floor Number & Lift/Elevator** | Crucial for families, seniors, and moving luggage | Add *Floor*, *Total Floors*, and *Lift Available* toggle |
| **Number of People Allowed** | Prevents mismatch (e.g., 4 friends inquiring for a 1-person room) | Add *Max Occupants* field |
| **Security Deposit & Brokerage** | Tenants want to know upfront move-in cash required | Add *Security Deposit* + *One-time / Brokerage Fee* (or `Zero Brokerage` badge) |
| **Availability Status Control** | Nothing hurts trust more than calling for an already-rented room | Add owner status: `Available`, `Reserved`, `Rented`, `Paused` + 30-day reminder email |
| **Owner Verification Badge** | Builds trust and cuts down scam listings | Admin can toggle *Verified Owner* checkmark |
| **Report Listing Button** | Lets users flag fake photos, scams, or wrong prices | Small *Report this listing* link on every room detail page |
| **Compare Rooms** | Users juggling 5–10 saved rooms love comparing side-by-side | Select 2–4 rooms from Wishlist to view rent, total cost, sqft, parking & rules in one table |
| **Exact vs Approximate Address Privacy** | Some owners don't want their exact door/unit number shown publicly | Optional toggle: show ~300m area circle until owner accepts the inquiry |
| **Contact / Visit Request Form** | Organized inbox instead of missed calls | Built-in *Request Visit / Message Owner* form with move-in date & preferred visit time |
| **Custom Location Radius** | "Near my office / university" is the #1 way people search | Search by landmark + `1 / 3 / 5 / 10 / 25 km` radius |
| **Notifications** | Keep users and owners informed | Simple email alerts: welcome, password reset, listing approved/rejected, new inquiry, inquiry reply |
| **Legal & Support Pages** | Required for Google Login approval & app store publishing later | Privacy Policy, Terms of Service, Contact/Support, Cookie notice, Delete Account option |

---

## 7. Mobile-App-Ready API Design

To make building a **future Android / iOS mobile app** smooth and fast, **every action** on the website will go through a clean, versioned REST API (`/api/v1/...`).

### Golden Rules for the API
- **Same backend for Web & Mobile:** Web uses secure HTTP-only cookies; Mobile App uses Bearer Access Token + Refresh Token.
- **Consistent JSON format:** Every response follows the same clean shape:
  - Success: `{ "success": true, "data": { ... }, "meta": { "page": 1, "limit": 20, "total": 140 } }`
  - Error: `{ "success": false, "error": { "code": "WISHLIST_LIMIT_REACHED", "message": "Maximum 20 properties allowed." } }`
- **Supports Language & Currency headers:** Clients can send `Accept-Language: en` and `X-Currency: USD` to receive localized labels and converted price estimates.
- **Pagination everywhere:** Large lists (search results, users, owners, inquiries) always load in pages (e.g., 20 items at a time) so the mobile app stays fast.

### Clean API Endpoint List

| Group | Method & Endpoint | Who Can Call | What It Does |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/v1/auth/register` | Public | Register with Name, Email, Password & Role (`USER` / `OWNER`) |
| | `POST /api/v1/auth/login` | Public | Login with Email & Password |
| | `POST /api/v1/auth/google` | Public | Login / Sign up with Google token (works for Web & Mobile) |
| | `POST /api/v1/auth/refresh` | Logged-in | Renew mobile access token |
| | `POST /api/v1/auth/logout` | Logged-in | Sign out and revoke session/token |
| | `POST /api/v1/auth/forgot-password` | Public | Send password reset link |
| **Profile** | `GET /api/v1/me` | Logged-in | Get current user profile, role, theme, language, currency |
| | `PATCH /api/v1/me` | Logged-in | Update profile, language, currency, or light/dark preference |
| | `DELETE /api/v1/me` | Logged-in | Account deletion request (required for future app stores) |
| **Public Preview** | `GET /api/v1/properties/preview` | Public | Limited teaser cards for Landing Page & Search Preview (no private details) |
| **Master Options** | `GET /api/v1/options` | Public | Fetch lists for dropdowns (property types, amenities, cost types, default restrictions, currencies, languages) |
| **Search & Details** | `GET /api/v1/properties` | **Logged-in** | Full search with location, radius, map bounds, and **all filters** + Featured-on-top sorting |
| | `GET /api/v1/properties/:id` | **Logged-in** | Full property detail (all photos, extra costs, rules, shared area, parking, map location, owner card) |
| **Wishlist** | `GET /api/v1/wishlist` | Logged-in | Get user's saved properties + count (`X/20`) |
| | `POST /api/v1/wishlist/:propertyId` | Logged-in | Save property (blocks at **20** with clear error code) |
| | `DELETE /api/v1/wishlist/:propertyId` | Logged-in | Remove property from wishlist |
| **Inquiries & Reports** | `POST /api/v1/properties/:id/inquiries` | User | Send message or visit request to owner |
| | `GET /api/v1/inquiries` | User / Owner | User sees sent requests; Owner sees received requests |
| | `PATCH /api/v1/inquiries/:id` | Owner | Reply / update status (`Responded`, `Visit Scheduled`, `Accepted`, `Declined`) |
| | `POST /api/v1/properties/:id/reports` | Logged-in | Report suspicious, fake, or already-rented listing |
| **Owner Management** | `GET /api/v1/owner/properties` | Owner | List all properties owned by the logged-in owner |
| | `POST /api/v1/owner/properties` | Owner | Create new property (save as Draft or submit) |
| | `PATCH /api/v1/owner/properties/:id` | Owner | Update any step of the property form |
| | `PATCH /api/v1/owner/properties/:id/status` | Owner | Mark as `Paused`, `Available`, or `Rented` |
| | `POST /api/v1/owner/properties/:id/duplicate` | Owner | Clone an existing property to save time |
| | `DELETE /api/v1/owner/properties/:id` | Owner | Remove property (soft delete) |
| | `POST /api/v1/uploads/images` | Owner / Admin | Upload property photos securely and get image URLs |
| **Featured (Future)** | `POST /api/v1/owner/properties/:id/boost` | Owner | Start paid "Show on Top" promotion (future phase) |
| **Admin** | `GET /api/v1/admin/dashboard` | Admin | Summary counts and platform stats |
| | `GET /api/v1/admin/users` | Admin | List/search all registered users |
| | `GET /api/v1/admin/owners` | Admin | List/search all registered owners + property counts |
| | `PATCH /api/v1/admin/accounts/:id` | Admin | Verify owner, suspend, reactivate, or ban account |
| | `GET /api/v1/admin/properties` | Admin | View all properties (filter by Draft / Pending / Live / Rejected / Featured) |
| | `PATCH /api/v1/admin/properties/:id/review` | Admin | Approve, Reject (with reason), or Feature/Unfeature property |
| | `GET /api/v1/admin/reports` | Admin | View & resolve reported listings |
| | `POST/PATCH /api/v1/admin/options/:type` | Admin | Add/edit amenities, restrictions, cost types, currencies, property types |

---

## 8. Simple Data Summary (What We Store)

You don't need to worry about database code yet — here is the simple list of records the system keeps:

1. **Accounts (Users, Owners, Admins):** Name, email, password (encrypted), Google account link, phone, photo, role, status, verified badge, preferred language/currency/theme.
2. **Properties:** Owner, title, description, property type, area (`sqft`), floor, furnishing, bathroom type, kitchen type, shared area details, parking details, available-for groups, rent amount, currency, billing cycle, deposit, location + Google Map coordinates, privacy toggle, status, future featured flags (`isFeatured`, `featuredUntil`).
3. **Property Images:** Multiple photo URLs, display order, cover photo marker, room tag.
4. **Property Additional Costs:** Multiple rows per property (type/name, Included/Fixed/Metered/Actual, amount, currency, unit, notes).
5. **Property Amenities:** Selected amenities per property.
6. **Property Restrictions:** Both **existing master rules** and **custom rules** typed by the owner.
7. **Wishlist:** Saved links between a user and up to **20 properties**.
8. **Inquiries & Visit Requests:** Messages, move-in dates, visit times, status.
9. **Reports & Admin Logs:** User complaints + history of admin approvals/suspensions.

---

## 9. Recommended Simple Build Plan

| Phase | What Gets Built | Result |
| :--- | :--- | :--- |
| **Step 1: Setup & Theme** | Next.js project, clean Light/Dark theme, Language & Currency switch structure, Landing Page | Beautiful, fast home screen ready |
| **Step 2: Login & Security** | Email/Password + Google Login, Role routing (User / Owner / Admin), Login-required gate on all room details | Secure access for all 3 roles |
| **Step 3: Master Lists & Owner Form** | Admin-managed dropdown lists + Easy 6-step Add Property form (with Google Maps, photos, extra costs, restrictions, parking, shared area) | Owners can add complete listings easily |
| **Step 4: Search & Room Detail** | Full Search page with all filters, List + Map view, Full Property Detail page, Wishlist (`20/20` limit), Compare view | Users can easily find & save rooms |
| **Step 5: Inquiries & Admin Panel** | Contact Owner / Visit Requests + Admin Dashboard (Users, Owners, Approvals, Reports, Master Lists) | Full marketplace management |
| **Step 6: Polish & Future Ready** | API docs for Mobile App, Privacy/Terms pages, Testing, Deployment | Ready for launch & future Android/iOS app |
| **Later Phase** | Paid **"Show on Top"** promotion, Online Payments, Real-time Chat, Mobile App, Reviews | Monetization & growth |

---

## 10. Quick Decisions to Confirm Before We Start Building

Please confirm these 4 quick points so we can start building right away:
1. **Default Approval Mode:** When an owner publishes a property, should it go **live immediately**, or wait for **Admin approval first**?
2. **Search Preview for Guests:** On the Search page before login, should guests see **blurred/limited teaser cards** (photo, city, price) and get prompted to login on click — or redirect straight to Login?
3. **Starting Languages & Currencies:** Which languages (e.g., English + Hindi) and default currency (e.g., `INR` / `USD`) should we include first?
4. **Tech Services:** Are you okay with **PostgreSQL + Prisma** for database, **NextAuth / Auth.js** for Email + Google Login, and **Cloudinary / UploadThing** for image uploads?
