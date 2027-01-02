<?php

namespace App\Console\Commands;

use App\Models\PmsProperty;
use App\Services\InnGeniusSyncService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SyncInnGeniusCommand extends Command
{
    protected $signature = 'pms:sync
        {--mode=delta : delta | backfill | reconcile | rolling | full}
        {--budget=45 : Max seconds per property meta sync (ignored for full)}
        {--property= : Optional single property id or code}';

    protected $description = 'Sync InnGenius reservations and roomRates charges into MySQL for fast, exact reporting.';

    public function handle(InnGeniusSyncService $sync): int
    {
        $mode = (string) $this->option('mode');
        $budget = max(10, (int) $this->option('budget'));
        $target = trim((string) ($this->option('property') ?? ''));

        if (!in_array($mode, ['delta', 'backfill', 'reconcile', 'rolling', 'full'], true)) {
            $this->error("Invalid mode: {$mode}");
            return self::FAILURE;
        }

        $query = PmsProperty::query()->where('enabled', true);
        if ($target !== '') {
            $query->where(fn ($q) => $q->where('id', $target)->orWhere('code', strtoupper($target)));
        }
        $properties = $query->get();

        if ($properties->isEmpty()) {
            $this->info('No enabled properties to sync.');
            return self::SUCCESS;
        }

        foreach ($properties as $property) {
            $metas = $mode === 'reconcile'
                ? ['reservationdetaileddb']
                : ['reservationdetaileddb', 'chargesdb'];

            foreach ($metas as $meta) {
                $result = $sync->syncMeta($property, $meta, $mode, $budget);
                if (!empty($result['skipped'])) {
                    continue;
                }
                $status = !empty($result['error']) ? "ERROR: {$result['error']}" : 'OK';
                $this->line(sprintf(
                    '[%s] %s (%s) pages=%d rows=%d end=%s %dms %s',
                    $property->code,
                    $meta,
                    $mode,
                    $result['pages_fetched'] ?? 0,
                    $result['rows_upserted'] ?? 0,
                    !empty($result['reached_end']) ? 'yes' : 'no',
                    $result['duration_ms'] ?? 0,
                    $status
                ));
            }
        }

        // Keep sync log table small (7 days retention)
        DB::table('pms_sync_logs')->where('created_at', '<', now()->subDays(7))->delete();

        return self::SUCCESS;
    }
}
