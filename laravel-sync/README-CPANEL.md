# cPanel Setup Guide — Laravel + MySQL PMS Sync Backend

This backend syncs InnGenius `reservationdetaileddb` and `chargesdb` (`roomRates`) incrementally into MySQL so **every property**, **every past/current/future date**, **every client portal link**, and **every Telegram/Email PDF** returns **100% exact Revenue Analysis in `< 1s`**.

## 1. Create Laravel Project & Database on cPanel
1. In **cPanel → MySQL Databases**, create:
   - A database (e.g. `user_pmssync`)
   - A database user with **ALL PRIVILEGES** on that database
2. Create a subdomain (e.g. `sync.yourdomain.com`) pointing to `/home/USER/sync-app/public` (PHP 8.2 or 8.3).
3. Install a fresh Laravel 11 or 12 project in `/home/USER/sync-app`:
   ```bash
   composer create-project laravel/laravel sync-app
   ```
4. Copy the files from `laravel-sync/` into `/home/USER/sync-app/` (preserving folder paths):
   - `config/pms_sync.php`
   - `database/migrations/2026_12_28_000001_create_pms_sync_tables.php`
   - `app/Models/PmsProperty.php`
   - `app/Http/Middleware/VerifySyncApiKey.php`
   - `app/Http/Controllers/SyncApiController.php`
   - `app/Services/InnGeniusSyncService.php`
   - `app/Services/RevenueAnalysisService.php`
   - `app/Console/Commands/SyncInnGeniusCommand.php`
   - `routes/api.php`
   - `routes/console.php`
5. Ensure API routing is enabled in `bootstrap/app.php` (Laravel 11/12):
   ```php
   ->withRouting(
       web: __DIR__.'/../routes/web.php',
       api: __DIR__.'/../routes/api.php',
       commands: __DIR__.'/../routes/console.php',
       health: '/up',
   )
   ```

## 2. Configure `.env` & Migrate
1. Generate a secret key:
   ```bash
   php -r "echo bin2hex(random_bytes(32)) . PHP_EOL;"
   ```
2. Add the keys from `laravel-sync/.env.example` into `/home/USER/sync-app/.env` (`DB_*` + `SYNC_API_KEY`).
3. Run migrations:
   ```bash
   php artisan migrate --force
   ```

## 3. Add 1 cPanel Cron Job
In **cPanel → Cron Jobs**, add a cron running **Every Minute (`* * * * *`)**:
```bash
* * * * * /usr/local/bin/php /home/USER/sync-app/artisan schedule:run >> /dev/null 2>&1
```
*(Replace `/usr/local/bin/php` with your cPanel PHP 8.2/8.3 CLI path and `USER` with your cPanel username.)*

What this cron runs automatically:
- **Every 5 min:** `pms:sync --mode=delta` (only new bookings & charges, ~2–5s)
- **Every 2 min:** `pms:sync --mode=backfill` (finishes 100% history automatically — RVT ~1 run, KOMSAN ~3 runs, RID01 ~10–15 min, then stops!)
- **Daily 03:00 AM (`Asia/Phnom_Penh`):** `pms:sync --mode=reconcile` (refreshes reservation statuses for late cancellations/no-shows)

## 4. Connect Next.js (Local & Vercel)
Add these 2 environment variables to `.env.local` and **Vercel → Project Settings → Environment Variables**:
```env
SYNC_BACKEND_URL=https://sync.yourdomain.com
SYNC_BACKEND_KEY=same-64-char-secret-as-SYNC_API_KEY
```
Redeploy Vercel. Once set:
- Saving/editing a hotel or its `Room Types Filter` in Admin automatically syncs the hotel into Laravel MySQL.
- For existing hotels already saved before setup, open each hotel in Admin and click **Save Changes** once (or call `POST /api/properties/upsert` / `php artisan pms:sync --mode=backfill`).
- All Revenue Analysis views, client links (`/p/[slug]`), Excel/PDF exports, and Telegram/Email scheduled PDFs automatically switch to instant `< 1s` MySQL queries!

## 5. Check Sync Status Anytime
```bash
curl -H "X-Sync-Api-Key: YOUR_KEY" https://sync.yourdomain.com/api/health
```
Look for `"resReachedEnd": true` and `"chgReachedEnd": true` on every hotel!
