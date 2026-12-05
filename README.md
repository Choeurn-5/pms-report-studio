# Report Studio — Multi-Property InnGenius PMS Analytics

A zero-database, customizable reporting studio, multi-property admin panel, and client download portal built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **TanStack Table**, **Recharts**, **SheetJS (`xlsx`)**, and **jsPDF**.

## Zero-Database Architecture

- **All PMS Data is Live:** Every report queries InnGenius PMS (`db.jsp`) directly on the server, joins datasets in memory, and streams results—no hotel or guest data is stored in a database.
- **No External DB Required:**
  - **Locally (`npm run dev`):** Properties and custom report templates persist automatically in `.data/report-studio.json`.
  - **On Vercel:** Properties and custom reports created in `/admin` or Studio are encrypted with `STUDIO_SECRET` (`AES-256-GCM`) and saved in browser storage, with 1-click **Client Share Links** (`/portal?p=...&r=...`) and optional `PMS_PROPERTIES_JSON` env vars to publish properties globally.

## Features

- **5 Raw + 3 Combined InnGenius Datasets**:
  - `combined_ledger` — All-in-One Combined PMS Ledger (Shifts + Funds + Reservations + Charges + Products)
  - `combined_reservations` — 360° Combined Reservations (Bookings + Charges + Funds + Shifts)
  - `combined_shifts` — Combined Shift Cashflow Summary (Shifts + Funds)
  - `paymentsdb`, `reservationdetaileddb`, `FullProductList`, `chargesdb`, `shift_activations`
- **Customizable Report Builder (`/`)** & **Client Download Portal (`/portal`)**:
  - Toggle, reorder, rename columns, create safe formula columns, filter (`AND`/`OR`), group with grand totals, visualize with charts, and export to **Excel (`.xlsx`)**, **PDF (`.pdf`)**, **CSV**, **TSV**, **JSON**, and **Print**.
- **Multi-Property Admin Panel (`/admin`)**:
  - Manage multiple InnGenius properties, test live connections, generate encrypted Client Links, and export/import JSON backups or `PMS_PROPERTIES_JSON`.

## Deploying to Vercel

1. Push to GitHub and import into Vercel.
2. In **Vercel → Project → Settings → Environment Variables**, set:
   - `STUDIO_SECRET`: a strong random 32+ character string.
   - `ADMIN_PASSWORD` *(optional)*: passcode to lock `/admin` and write APIs.
   - `PMS_PROPERTIES_JSON` *(optional)*: JSON array of pre-seeded hotels for all clients.
3. Deploy!
