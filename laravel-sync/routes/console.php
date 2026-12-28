<?php

use Illuminate\Support\Facades\Schedule;

// Fast incremental sync every 5 minutes (pulls only new rows since highest_id)
Schedule::command('pms:sync --mode=delta --budget=45')
    ->everyFiveMinutes()
    ->withoutOverlapping(10);

// Automatic background backfill every 2 minutes until every hotel reaches 100% end-of-DB
Schedule::command('pms:sync --mode=backfill --budget=45')
    ->everyTwoMinutes()
    ->withoutOverlapping(10);

// Nightly status reconcile at 03:00 AM Cambodia time (updates late cancellations / no-shows)
Schedule::command('pms:sync --mode=reconcile --budget=90')
    ->dailyAt('03:00')
    ->timezone('Asia/Phnom_Penh')
    ->withoutOverlapping(15);
