# Report Studio — Multi-Property InnGenius PMS Analytics

A customizable reporting studio, multi-property admin panel, and client download portal built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **TanStack Table**, **Recharts**, **SheetJS (`xlsx`)**, and **jsPDF**.

## Features

- **5 Live InnGenius PMS Datasets**:
  - `paymentsdb` — Funds Transactions (collect, deposit, withdraw, net flow, payment methods)
  - `reservationdetaileddb` — Detailed Reservation List (check-in/out, nights, room types, OTA sources, ADR, balance)
  - `FullProductList` — Full Product List (POS outlets, categories, pricing ex/incl tax, tax rates)
  - `chargesdb` — Product & Service Transactions (room rates, service charges, taxes, qty, folio links)
  - `shift_activations` — Shift Start / Ends (front desk & POS shifts, operators)
- **Customizable Report Builder (`/`)**:
  - Toggle, reorder, and rename any column header
  - Create calculated formula columns (e.g., `collect - withdraw`, `avg_rate * nights`) without Excel
  - Date Range Picker with presets (`Today`, `Yesterday`, `7D`, `30D`, `MTD`, `Last Mo`, `YTD`, `All`), calendar inputs, date-field selector, and period shifting
  - Quick search, dynamic facet filters, and multi-rule `AND` / `OR` filter builder
  - Grouping & summary mode with expandable detail rows and grand totals
  - Customizable KPI cards and interactive charts (Bar, Line, Area, Donut/Pie)
  - Save unlimited custom report templates scoped to specific properties or all properties
- **Client Download Portal (`/portal`)**:
  - Clean, client-facing portal to select property & published report, filter dates, and download in **Excel (`.xlsx`)**, **PDF (`.pdf`)**, **CSV (`.csv`)**, **TSV (`.tsv`)**, **JSON (`.json`)**, or **Print**
- **Multi-Property Admin Panel (`/admin`)**:
  - Add, edit, disable, or delete multiple InnGenius properties (each with its own `pid`, credentials, currency, and timezone)
  - Live connection tester per property
  - Template visibility & duplication controls
  - JSON Backup / Restore & Vercel storage diagnostics
- **Light, Dark, and System Theme**:
  - Respects OS color scheme by default with zero-flash theme persistence (`Auto` / `Light` / `Dark`)

## Local Development

1. Copy `.env.example` to `.env.local` and configure `STUDIO_SECRET` (and optionally `PMS_PROPERTIES_JSON` or add properties in `/admin`):
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies & run the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000)

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. In **Vercel → Settings → Environment Variables**, configure:
   - `STUDIO_SECRET`: a strong random string used to encrypt stored property passwords.
   - `ADMIN_PASSWORD` *(recommended)*: passcode required to add/edit properties or save templates in `/admin` and `/`.
   - **Persistent Storage (recommended for multi-property & custom templates):** Connect **Upstash Redis / Vercel KV** from the Vercel Marketplace so `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set automatically.
   - *(Optional)* `PMS_PROPERTIES_JSON`: pre-seed properties directly via env var (wrapped in single quotes if testing locally).
3. Deploy! Clients can visit `/portal` (or a direct share link `/portal?property=...&report=...`) to filter and download their reports.
