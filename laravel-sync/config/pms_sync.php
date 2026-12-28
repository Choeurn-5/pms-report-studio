<?php

return [
    'api_key' => env('SYNC_API_KEY', ''),
    'default_base_url' => env('INNGENIUS_DEFAULT_BASE_URL', 'https://app.inngeniuspms.com/hoteldesk/db.jsp'),
    'timeout_seconds' => (int) env('INNGENIUS_TIMEOUT_SECONDS', 45),
    'backfill_budget_seconds' => (int) env('INNGENIUS_BACKFILL_BUDGET_SECONDS', 45),
    'reconcile_pages' => (int) env('INNGENIUS_RECONCILE_PAGES', 15),
    'page_delay_ms' => (int) env('INNGENIUS_PAGE_DELAY_MS', 250),
];
