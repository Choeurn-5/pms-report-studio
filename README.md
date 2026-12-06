# Report Studio — Multi-Property InnGenius PMS Analytics

A customizable hospitality reporting studio, multi-property admin panel, and client download portal built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Firebase Cloud Firestore (`firebase-admin`)**, **TanStack Table**, **Recharts**, **SheetJS (`xlsx`)**, and **jsPDF**.

## Architecture

- **Firebase Cloud Firestore (`studio_properties` & `studio_templates`):**
  Stores all multi-property configurations (with `AES-256-GCM` encrypted InnGenius passwords) and custom report templates server-side via `firebase-admin`.
- **Live PMS Data Streaming:**
  Hotel reservations, funds, charges, products, and shifts are queried **live** from InnGenius PMS (`db.jsp`), joined in memory, and never duplicated into external storage.

## Features

- **5 Raw + 3 Combined InnGenius Datasets**:
  - `combined_ledger` — All-in-One Combined PMS Ledger (Shifts + Funds + Reservations + Charges + Products — 100 fields)
  - `combined_reservations` — 360° Combined Reservations (Bookings + Charges + Funds + Shifts)
  - `combined_shifts` — Combined Shift Cashflow Summary (Shifts + Funds)
  - `paymentsdb`, `reservationdetaileddb`, `FullProductList`, `chargesdb`, `shift_activations`
- **Customizable Report Builder (`/`)** & **Client Download Portal (`/portal`)**:
  - Toggle, reorder, rename columns, create safe formula columns, filter (`AND`/`OR`), group with grand totals, visualize with charts, and export to **Excel (`.xlsx`)**, **PDF (`.pdf`)**, **CSV**, **TSV**, **JSON**, and **Print**.
- **Multi-Property Admin Panel (`/admin`)**:
  - Add, edit, disable, or delete multiple InnGenius properties, test live connections, manage client portal report visibility, and export/import JSON backups.

## Deploying to Vercel

1. Push to GitHub and import into Vercel.
2. In **Vercel → Project → Settings → Environment Variables**, set:
   - `FIREBASE_SERVICE_ACCOUNT_BASE64`: single-line Base64 string of your Firebase Service Account JSON.
   - `STUDIO_SECRET`: a strong random 32+ character string.
   - `ADMIN_PASSWORD` *(optional)*: passcode to lock `/admin` and write APIs.
3. Ensure your Firebase service account (`firebase-adminsdk-fbsvc@...`) has the **Cloud Datastore User** role in Google Cloud IAM.
4. Deploy!
