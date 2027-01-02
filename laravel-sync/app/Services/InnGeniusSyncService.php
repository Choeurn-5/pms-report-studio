<?php

namespace App\Services;

use App\Models\PmsProperty;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;

class InnGeniusSyncService
{
    private const PAGE_SIZE = 200;

    private static bool $schemaChecked = false;

    /**
     * Automatically ensures History & Forecast reservation columns exist even on
     * cPanel hosts without SSH/terminal access, and queues reservation re-backfill once.
     */
    public function ensureExtendedReservationSchema(): void
    {
        if (self::$schemaChecked) {
            return;
        }
        self::$schemaChecked = true;

        if (!Schema::hasColumn('pms_reservations', 'party')) {
            Schema::table('pms_reservations', function (Blueprint $table) {
                $table->boolean('party')->default(false)->after('avg_rate');
                $table->unsignedBigInteger('party_id')->default(0)->after('party');
                $table->string('source', 120)->default('')->after('party_id');
                $table->unsignedSmallInteger('nadult')->default(0)->after('source');
                $table->unsignedSmallInteger('nchild')->default(0)->after('nadult');
            });

            // Non-destructive re-upsert of existing reservations to populate party/source/pax
            DB::table('pms_properties')->update([
                'res_reached_end' => false,
                'res_backfill_page' => 0,
            ]);
        }
    }

    private function extractYmd(mixed $raw): ?string
    {
        if ($raw === null) {
            return null;
        }
        $s = trim((string) $raw);
        if ($s === '') {
            return null;
        }
        if (preg_match('/(\d{4}-\d{2}-\d{2})/', $s, $m)) {
            return $m[1];
        }
        if (preg_match('/^(\d{1,2})\/(\d{1,2})\/(\d{4})/', $s, $m)) {
            return sprintf('%04d-%02d-%02d', (int) $m[3], (int) $m[1], (int) $m[2]);
        }
        return null;
    }

    private function toBoolFlag(mixed $raw): bool
    {
        if (is_bool($raw)) {
            return $raw;
        }
        $v = strtolower(trim((string) $raw));
        return $v === 'true' || $v === '1' || $v === 'yes';
    }

    private function buildUrl(PmsProperty $property, string $meta, int $page): string
    {
        $base = trim($property->base_url ?: (string) config('pms_sync.default_base_url', env('INNGENIUS_DEFAULT_BASE_URL', 'https://app.inngeniuspms.com/hoteldesk/db.jsp')));
        $sep = str_contains($base, '?') ? '&' : '?';
        return $base . $sep . http_build_query([
            'pid' => trim($property->pid),
            'meta' => $meta,
            'page' => $page,
        ]);
    }

    /**
     * Fetch one page from InnGenius db.jsp with timeout and 429/transient retry.
     *
     * @return array<int, array<string, mixed>>
     */
    private function fetchPage(PmsProperty $property, string $meta, int $page): array
    {
        $password = Crypt::decryptString($property->password_encrypted);
        $timeout = max(15, (int) config('pms_sync.timeout_seconds', env('INNGENIUS_TIMEOUT_SECONDS', 45)));
        $url = $this->buildUrl($property, $meta, $page);

        $lastErr = null;
        for ($attempt = 0; $attempt < 3; $attempt++) {
            try {
                $response = Http::withBasicAuth($property->username, $password)
                    ->acceptJson()
                    ->timeout($timeout)
                    ->get($url);

                if ($response->status() === 429) {
                    $retryAfter = (int) $response->header('Retry-After', '8');
                    sleep(min(20, max(4, $retryAfter)));
                    continue;
                }

                if (!$response->successful()) {
                    throw new \RuntimeException("InnGenius HTTP {$response->status()}: " . substr($response->body(), 0, 200));
                }

                $body = $response->body();
                // InnGenius db.jsp often serves ISO-8859-1 JSON (e.g. accented guest names)
                if (!mb_check_encoding($body, 'UTF-8')) {
                    $body = mb_convert_encoding($body, 'UTF-8', 'ISO-8859-1');
                }
                // Strip UTF-8 BOM if present
                $body = preg_replace('/^\xEF\xBB\xBF/', '', $body) ?? $body;

                $decoded = json_decode($body, true, 512, JSON_INVALID_UTF8_SUBSTITUTE);
                if (is_array($decoded) && array_key_exists('error', $decoded)) {
                    throw new \RuntimeException('InnGenius API error: ' . (string) $decoded['error']);
                }
                if (!is_array($decoded)) {
                    throw new \RuntimeException('Unexpected non-array response from InnGenius db.jsp: ' . json_last_error_msg());
                }

                // Strip InnGenius SQL alias prefix ("d.id" -> "id", "d.typeofcharge" -> "typeofcharge", etc.)
                $cleaned = [];
                foreach ($decoded as $item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $row = [];
                    foreach ($item as $k => $v) {
                        $ck = is_string($k) && str_starts_with($k, 'd.') ? substr($k, 2) : $k;
                        $row[$ck] = $v;
                    }
                    $cleaned[] = $row;
                }

                return $cleaned;
            } catch (\Throwable $e) {
                $lastErr = $e;
                if ($attempt < 2) {
                    sleep(2 * ($attempt + 1));
                    continue;
                }
            }
        }

        throw $lastErr ?? new \RuntimeException('Failed to fetch InnGenius page');
    }

    /**
     * Upsert a batch of normalized rows and return watermark stats.
     *
     * @param array<int, array<string, mixed>> $rawRows
     * @return array{upserted: int, min_id: int, max_id: int, oldest_created: ?string, reached_end: bool}
     */
    private function persistPage(PmsProperty $property, string $meta, array $rawRows): array
    {
        $rawCount = count($rawRows);
        $reachedEnd = $rawCount < self::PAGE_SIZE;
        $minId = PHP_INT_MAX;
        $maxId = 0;
        $oldestCreated = null;
        $now = now();

        if ($meta === 'reservationdetaileddb') {
            $batch = [];
            foreach ($rawRows as $d) {
                if (!is_array($d)) {
                    continue;
                }
                $resId = (int) ($d['id'] ?? 0);
                if ($resId > 0) {
                    if ($resId < $minId) $minId = $resId;
                    if ($resId > $maxId) $maxId = $resId;
                }
                $createdDay = $this->extractYmd($d['datecreated'] ?? null);
                if ($createdDay && ($oldestCreated === null || $createdDay < $oldestCreated)) {
                    $oldestCreated = $createdDay;
                }
                $batch[$resId > 0 ? $resId : count($batch)] = [
                    'property_id' => $property->id,
                    'res_id' => $resId,
                    'state' => (int) ($d['state'] ?? 0),
                    'roomtype' => mb_substr(trim((string) ($d['roomtype'] ?? 'Unassigned')), 0, 191),
                    'roomno' => mb_substr(trim((string) ($d['roomno'] ?? '-')), 0, 100),
                    'cindate' => $this->extractYmd($d['cindate'] ?? null),
                    'coutdate' => $this->extractYmd($d['coutdate'] ?? null),
                    'avg_rate' => round((float) ($d['avg_rate'] ?? 0), 2),
                    'party' => $this->toBoolFlag($d['party'] ?? false),
                    'party_id' => max(0, (int) ($d['party_id'] ?? 0)),
                    'source' => mb_substr(trim((string) ($d['source'] ?? '')), 0, 120),
                    'nadult' => max(0, min(65000, (int) ($d['nadult'] ?? 0))),
                    'nchild' => max(0, min(65000, (int) ($d['nchild'] ?? 0))),
                    'created_day' => $createdDay,
                    'updated_at' => $now,
                ];
            }
            if (!empty($batch)) {
                DB::table('pms_reservations')->upsert(
                    array_values($batch),
                    ['property_id', 'res_id'],
                    [
                        'state',
                        'roomtype',
                        'roomno',
                        'cindate',
                        'coutdate',
                        'avg_rate',
                        'party',
                        'party_id',
                        'source',
                        'nadult',
                        'nchild',
                        'created_day',
                        'updated_at',
                    ]
                );
            }
            return [
                'upserted' => count($batch),
                'min_id' => $minId === PHP_INT_MAX ? 0 : $minId,
                'max_id' => $maxId,
                'oldest_created' => $oldestCreated,
                'reached_end' => $reachedEnd,
            ];
        }

        // chargesdb: store roomRates with STABLE identity hash so edited amount/tax/product overwrites cleanly
        $batch = [];
        $incomingChargeIds = [];
        $expectedKeyByTuple = [];

        foreach ($rawRows as $d) {
            if (!is_array($d)) {
                continue;
            }
            $chgId = (int) ($d['id'] ?? 0);
            if ($chgId > 0) {
                if ($chgId < $minId) $minId = $chgId;
                if ($chgId > $maxId) $maxId = $chgId;
            }
            $createdDay = $this->extractYmd($d['datecreated'] ?? null);
            if ($createdDay && ($oldestCreated === null || $createdDay < $oldestCreated)) {
                $oldestCreated = $createdDay;
            }

            $typeofcharge = trim((string) ($d['typeofcharge'] ?? 'charge'));
            if (!str_contains(strtolower($typeofcharge), 'roomrate')) {
                continue;
            }

            $folioitemId = (int) ($d['folioitem_id'] ?? 0);
            $taxId = isset($d['tax_id']) && trim((string) $d['tax_id']) !== '' ? mb_substr(trim((string) $d['tax_id']), 0, 64) : null;
            $amount = round((float) ($d['amount'] ?? 0), 4);
            $tax = trim((string) ($d['tax'] ?? 'None'));
            if ($tax === '') $tax = 'None';
            $product = trim((string) ($d['product'] ?? 'Unspecified'));
            if ($product === '') $product = 'Unspecified';

            $tuple = "{$chgId}|{$typeofcharge}|" . ($taxId ?? '') . "|{$folioitemId}";
            $hashKey = hash('sha256', $tuple);

            if ($chgId > 0) {
                $incomingChargeIds[$chgId] = true;
                $expectedKeyByTuple[$tuple] = $hashKey;
            }

            $batch[$hashKey] = [
                'property_id' => $property->id,
                'charge_key' => $hashKey,
                'charge_id' => $chgId,
                'reservation_id' => (int) ($d['reservation_id'] ?? 0),
                'folioitem_id' => $folioitemId,
                'tax_id' => $taxId,
                'typeofcharge' => mb_substr($typeofcharge, 0, 64),
                'chargedate' => $this->extractYmd($d['chargedate'] ?? null),
                'created_day' => $createdDay,
                'amount' => $amount,
                'tax' => mb_substr($tax, 0, 120),
                'product' => mb_substr($product, 0, 191),
                'updated_at' => $now,
            ];
        }

        if (!empty($batch)) {
            if (!empty($incomingChargeIds)) {
                $existingRows = DB::table('pms_charges')
                    ->where('property_id', $property->id)
                    ->whereIn('charge_id', array_keys($incomingChargeIds))
                    ->select(['id', 'charge_id', 'typeofcharge', 'tax_id', 'folioitem_id', 'charge_key'])
                    ->get();

                $staleIds = [];
                foreach ($existingRows as $ex) {
                    $exTuple = "{$ex->charge_id}|{$ex->typeofcharge}|" . ($ex->tax_id ?? '') . "|{$ex->folioitem_id}";
                    if (isset($expectedKeyByTuple[$exTuple]) && $ex->charge_key !== $expectedKeyByTuple[$exTuple]) {
                        $staleIds[] = $ex->id;
                    }
                }
                if (!empty($staleIds)) {
                    DB::table('pms_charges')->whereIn('id', $staleIds)->delete();
                }
            }

            DB::table('pms_charges')->upsert(
                array_values($batch),
                ['property_id', 'charge_key'],
                ['reservation_id', 'chargedate', 'created_day', 'amount', 'tax', 'product', 'updated_at']
            );
        }

        return [
            'upserted' => count($batch),
            'min_id' => $minId === PHP_INT_MAX ? 0 : $minId,
            'max_id' => $maxId,
            'oldest_created' => $oldestCreated,
            'reached_end' => $reachedEnd,
        ];
    }

    /**
     * Sync one meta dataset for a property in mode: delta | backfill | reconcile | rolling | full.
     */
    public function syncMeta(PmsProperty $property, string $meta, string $mode = 'delta', int $budgetSeconds = 45): array
    {
        $this->ensureExtendedReservationSchema();
        $property->refresh();

        $prefix = $meta === 'reservationdetaileddb' ? 'res' : 'chg';
        $highestIdCol = "{$prefix}_highest_id";
        $oldestCol = "{$prefix}_oldest_created";
        $backfillPageCol = "{$prefix}_backfill_page";
        $reachedCol = "{$prefix}_reached_end";
        $syncedAtCol = "{$prefix}_last_synced_at";

        $startedAt = microtime(true);
        $delayMs = max(0, (int) config('pms_sync.page_delay_ms', env('INNGENIUS_PAGE_DELAY_MS', 250)));
        $reconcilePages = max(1, (int) config('pms_sync.reconcile_pages', env('INNGENIUS_RECONCILE_PAGES', 15)));

        $prevHighestId = (int) $property->{$highestIdCol};
        $rollingCursorKey = "pms_rolling_cursor:{$property->id}:{$meta}";
        $rollingStartKey = "pms_rolling_started:{$property->id}:{$meta}";
        $rollingSeenKey = "pms_rolling_seen:{$property->id}:{$meta}";
        $startPage = 0;

        if ($mode === 'backfill') {
            if ($property->{$reachedCol}) {
                return ['skipped' => true, 'reason' => 'already_complete'];
            }
            $startPage = max(0, ((int) $property->{$backfillPageCol}) - 2);
        } elseif ($mode === 'rolling') {
            $startPage = max(0, (int) Cache::get($rollingCursorKey, 0));
            if ($startPage === 0 || !Cache::has($rollingStartKey)) {
                $startPage = 0;
                Cache::put($rollingCursorKey, 0, now()->addDays(7));
                Cache::put($rollingStartKey, now()->subSeconds(5)->toDateTimeString(), now()->addDays(7));
                Cache::put($rollingSeenKey, 0, now()->addDays(7));
            }
        }

        $pagesFetched = 0;
        $rowsUpserted = 0;
        $prunedRows = 0;
        $reachedEnd = (bool) $property->{$reachedCol};
        $wrappedRolling = false;
        $error = null;
        $page = $startPage;

        try {
            while (true) {
                $elapsed = microtime(true) - $startedAt;
                if ($mode !== 'full' && $elapsed >= $budgetSeconds) {
                    break;
                }
                if ($mode === 'reconcile' && $pagesFetched >= $reconcilePages) {
                    break;
                }
                if ($mode === 'rolling' && $pagesFetched >= 12) {
                    break;
                }

                $rawRows = $this->fetchPage($property, $meta, $page);
                $pagesFetched++;
                $stats = $this->persistPage($property, $meta, $rawRows);
                $rowsUpserted += $stats['upserted'];

                if ($mode === 'rolling') {
                    $totalSeen = ((int) Cache::get($rollingSeenKey, 0)) + $stats['upserted'];
                    Cache::put($rollingSeenKey, $totalSeen, now()->addDays(7));
                }

                if ($stats['max_id'] > (int) $property->{$highestIdCol}) {
                    $property->{$highestIdCol} = $stats['max_id'];
                }
                if (
                    $stats['oldest_created'] !== null &&
                    ($property->{$oldestCol} === null || $stats['oldest_created'] < (string) $property->{$oldestCol})
                ) {
                    $property->{$oldestCol} = $stats['oldest_created'];
                }
                if ($mode === 'backfill' || $mode === 'full') {
                    $property->{$backfillPageCol} = max((int) $property->{$backfillPageCol}, $page + 1);
                }

                if ($stats['reached_end']) {
                    if ($mode === 'rolling') {
                        $sweepStart = Cache::get($rollingStartKey);
                        $totalSeen = (int) Cache::get($rollingSeenKey, 0);
                        $table = $meta === 'reservationdetaileddb' ? 'pms_reservations' : 'pms_charges';
                        $existingCount = (int) DB::table($table)->where('property_id', $property->id)->count();
                        if ($sweepStart && $existingCount > 0 && $totalSeen >= (int) floor($existingCount * 0.5)) {
                            $prunedRows = DB::table($table)
                                ->where('property_id', $property->id)
                                ->where('updated_at', '<', $sweepStart)
                                ->delete();
                        }
                        Cache::forget($rollingStartKey);
                        Cache::forget($rollingSeenKey);
                        Cache::put($rollingCursorKey, 0, now()->addDays(7));
                        $wrappedRolling = true;
                        break;
                    }
                    $reachedEnd = true;
                    $property->{$reachedCol} = true;
                    $property->save();
                    break;
                }

                if ($mode === 'delta' && $prevHighestId > 0 && $stats['min_id'] > 0 && $stats['min_id'] <= $prevHighestId) {
                    break;
                }

                $property->save();
                $page++;

                if ($mode === 'rolling') {
                    Cache::put($rollingCursorKey, $page, now()->addDays(7));
                }

                if ($delayMs > 0) {
                    usleep($delayMs * 1000);
                }
            }

            $property->{$syncedAtCol} = now();
            $property->save();
        } catch (\Throwable $e) {
            $error = $e->getMessage();
        }

        $effectiveEnd = $mode === 'rolling' ? $wrappedRolling : $reachedEnd;
        $durationMs = (int) round((microtime(true) - $startedAt) * 1000);
        DB::table('pms_sync_logs')->insert([
            'property_id' => $property->id,
            'meta' => $meta,
            'mode' => $mode,
            'pages_fetched' => $pagesFetched,
            'rows_upserted' => $rowsUpserted,
            'reached_end' => $effectiveEnd,
            'error' => $error,
            'duration_ms' => $durationMs,
            'created_at' => now(),
        ]);

        return [
            'property_id' => $property->id,
            'meta' => $meta,
            'mode' => $mode,
            'start_page' => $startPage,
            'pages_fetched' => $pagesFetched,
            'rows_upserted' => $rowsUpserted,
            'pruned_rows' => $prunedRows,
            'reached_end' => $effectiveEnd,
            'error' => $error,
            'duration_ms' => $durationMs,
        ];
    }
}
