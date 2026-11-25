# Connecting the website to the CRM

The website reads packages, package pages, group departure dates and blogs from the TripGalileo CRM
(TravBizz "Galileo" CRM, Website API), and sends every enquiry into it as a Client + Query.

## 1. Get an API key (CRM admin)

CRM → **Settings → Data Administration → API Docs → Generate Website API Key**.
Name it "New Website" so it is distinguishable from the keys the current site already uses.

## 2. Local development

```bash
cp .env.example .env.local      # then paste the key into CRM_API_KEY
npm run crm:inspect             # prints what the CRM returns (checks field mapping)
npm run dev
```

## 3. Production (cPanel / Apache with PHP)

1. `npm run build` with `VITE_CRM_ENABLED=1` set (it is baked into the build).
2. Upload the contents of `dist/` to `public_html/`. This includes `.htaccess` (page routing) and `api/crm.php`.
3. Put the key **outside** `public_html`, in `crm-config.php` next to it:
   ```php
   <?php return ['api_key' => 'tbz_...'];
   ```
   (or set an environment variable `CRM_API_KEY`).
4. If the domain moves away from the server that hosts the CRM, set `CRM_BASE_URL` to wherever
   `/crm/api/` is still served.

## What `api/crm.php` allows

| Allowed | Blocked |
|---|---|
| Package list & detail, package days/services/options/terms, group slots, themes, destinations, website content (blogs, banners, pages), website settings | WhatsApp send, mail send, every other CRM module/table |
| `lead.create` (validated, max 8 per visitor per hour, bot honeypot) | |

Read responses are cached for 5 minutes, so edits in the CRM appear on the site within 5 minutes.

## What the team does in the CRM

- **Add / edit a package:** Itineraries → open builder → turn on **Live on Website**.
- **Show a price:** fill **Package Options → Per Adult** in the itinerary's costing. Packages without a price show "On request".
- **Group departures:** add GIT date slots to a GIT itinerary — they appear under Group Tours and on the package page.
- **Blogs:** Website Settings → Blogs.
- **Enquiries:** arrive in Queries (source: website) with package, page and campaign details in the message.

## Customer Sign in (client portal)

The navbar **Sign in** button opens a popup (mobile OTP, email + password, create account, forgot password).
After login, customers get **My Account** (`/account`): package / flight / hotel bookings with paid and pending
amounts, invoice / itinerary / ticket downloads, and their profile and passport details.

It uses the same login backend as the old website (`/ajax/client-auth.php` and `/client-document.php`), so
existing customer accounts keep working:

- **Dev:** Vite proxies `/api/client-auth.php` and `/api/client-document.php` to tripgalileo.com.
- **Production:** `api/client-auth.php` and `api/client-document.php` relay to the old backend and pass the
  session cookie. If the old backend moves, set `CLIENT_AUTH_UPSTREAM` / `CLIENT_DOCUMENT_UPSTREAM`.
- Turn login options on/off in the CRM: Website Settings → Client Portal (OTP needs an SMS provider there).
