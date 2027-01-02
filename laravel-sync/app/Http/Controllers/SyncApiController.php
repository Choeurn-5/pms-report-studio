<?php

namespace App\Http\Controllers;

use App\Models\PmsProperty;
use App\Services\HistoryForecastService;
use App\Services\InnGeniusSyncService;
use App\Services\RevenueAnalysisService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class SyncApiController extends Controller
{
    public function health(): JsonResponse
    {
        $props = PmsProperty::query()->orderBy('code')->get();
        $data = [];
        foreach ($props as $p) {
            $data[] = [
                'id' => $p->id,
                'code' => $p->code,
                'name' => $p->name,
                'enabled' => $p->enabled,
                'resCount' => DB::table('pms_reservations')->where('property_id', $p->id)->count(),
                'chgCount' => DB::table('pms_charges')->where('property_id', $p->id)->count(),
                'resReachedEnd' => $p->res_reached_end,
                'chgReachedEnd' => $p->chg_reached_end,
                'oldestResDay' => $p->res_oldest_created,
                'oldestChgDay' => $p->chg_oldest_created,
                'resLastSyncedAt' => $p->res_last_synced_at?->toIso8601String(),
                'chgLastSyncedAt' => $p->chg_last_synced_at?->toIso8601String(),
            ];
        }

        return response()->json(['ok' => true, 'properties' => $data]);
    }

    public function upsertProperty(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id' => 'required|string|max:100',
            'code' => 'required|string|max:32',
            'name' => 'required|string|max:191',
            'pid' => 'required|string|max:191',
            'baseUrl' => 'nullable|string|max:255',
            'username' => 'required|string|max:191',
            'password' => 'nullable|string',
            'currency' => 'nullable|string|max:16',
            'timezone' => 'nullable|string|max:64',
            'hiddenRoomTypes' => 'nullable|array',
            'enabled' => 'nullable|boolean',
        ]);

        $existing = PmsProperty::find($validated['id']);
        $passwordEncrypted = !empty($validated['password'])
            ? Crypt::encryptString($validated['password'])
            : ($existing?->password_encrypted ?? '');

        if ($passwordEncrypted === '') {
            return response()->json(['error' => 'Password is required for a new synced property.'], 422);
        }

        $prop = PmsProperty::updateOrCreate(
            ['id' => $validated['id']],
            [
                'code' => strtoupper(trim($validated['code'])),
                'name' => trim($validated['name']),
                'pid' => trim($validated['pid']),
                'base_url' => trim((string) ($validated['baseUrl'] ?? 'https://app.inngeniuspms.com/hoteldesk/db.jsp')),
                'username' => trim($validated['username']),
                'password_encrypted' => $passwordEncrypted,
                'currency' => trim((string) ($validated['currency'] ?? 'USD')),
                'timezone' => trim((string) ($validated['timezone'] ?? 'Asia/Phnom_Penh')),
                'hidden_room_types' => array_key_exists('hiddenRoomTypes', $validated)
                    ? $validated['hiddenRoomTypes']
                    : ($existing?->hidden_room_types),
                'enabled' => $validated['enabled'] ?? true,
            ]
        );

        return response()->json([
            'ok' => true,
            'id' => $prop->id,
            'resReachedEnd' => $prop->res_reached_end,
            'chgReachedEnd' => $prop->chg_reached_end,
        ]);
    }

    public function updateHiddenRoomTypes(Request $request, string $id): JsonResponse
    {
        $prop = PmsProperty::find($id);
        if (!$prop) {
            return response()->json(['error' => 'Property not found.'], 404);
        }
        $hidden = $request->input('hiddenRoomTypes');
        $prop->hidden_room_types = is_array($hidden)
            ? array_values(array_unique(array_filter(array_map('trim', $hidden))))
            : null;
        $prop->save();

        return response()->json(['ok' => true, 'hiddenRoomTypes' => $prop->hidden_room_types]);
    }

    public function deleteProperty(string $id): JsonResponse
    {
        PmsProperty::where('id', $id)->delete();
        return response()->json(['ok' => true]);
    }

    public function revenueAnalysis(Request $request, RevenueAnalysisService $service): JsonResponse
    {
        $propertyId = trim((string) $request->query('propertyId', ''));
        if ($propertyId === '') {
            return response()->json(['error' => 'propertyId is required.'], 400);
        }
        $prop = PmsProperty::find($propertyId);
        if (!$prop) {
            return response()->json(['error' => 'Property not synced yet on Laravel backend.'], 404);
        }

        $startDate = $request->query('startDate') ?: null;
        $endDate = $request->query('endDate') ?: null;
        return response()->json(['ok' => true] + $service->build($prop, $startDate, $endDate));
    }

    public function historyForecast(Request $request, HistoryForecastService $service): JsonResponse
    {
        if (!Schema::hasColumn('pms_reservations', 'party')) {
            return response()->json(['error' => 'History & Forecast columns are not initialized yet.'], 503);
        }
        $propertyId = trim((string) $request->query('propertyId', ''));
        if ($propertyId === '') {
            return response()->json(['error' => 'propertyId is required.'], 400);
        }
        $prop = PmsProperty::find($propertyId);
        if (!$prop) {
            return response()->json(['error' => 'Property not synced yet on Laravel backend.'], 404);
        }

        $startDate = $request->query('startDate') ?: null;
        $endDate = $request->query('endDate') ?: null;
        return response()->json(['ok' => true] + $service->build($prop, $startDate, $endDate));
    }

    public function triggerSync(Request $request, InnGeniusSyncService $sync): JsonResponse
    {
        $propertyId = trim((string) $request->input('propertyId', ''));
        $mode = (string) $request->input('mode', 'delta');
        if (!in_array($mode, ['delta', 'backfill', 'reconcile', 'rolling'], true)) {
            $mode = 'delta';
        }
        $prop = PmsProperty::find($propertyId);
        if (!$prop) {
            return response()->json(['error' => 'Property not found.'], 404);
        }

        $res = $sync->syncMeta($prop, 'reservationdetaileddb', $mode, 25);
        $chg = $sync->syncMeta($prop, 'chargesdb', $mode, 25);
        return response()->json(['ok' => true, 'reservations' => $res, 'charges' => $chg]);
    }

    /**
     * HTTP-safe cron endpoint for external schedulers (e.g., cron-job.org).
     * Processes one incomplete hotel (backfill) or runs fast delta + rolling reconcile across enabled hotels
     * within a safe HTTP time budget.
     */
    public function cronSync(Request $request, InnGeniusSyncService $sync): JsonResponse
    {
        @set_time_limit(90);

        $mode = (string) $request->query('mode', 'auto');
        if (!in_array($mode, ['auto', 'delta', 'backfill', 'reconcile', 'rolling'], true)) {
            $mode = 'auto';
        }

        $lock = Cache::lock('pms_http_cron_sync', 90);
        if (!$lock->get()) {
            return response()->json(['ok' => true, 'skipped' => true, 'reason' => 'already_running']);
        }

        try {
            $sync->ensureExtendedReservationSchema();
            $results = [];
            $startedAt = microtime(true);

            // Auto mode: prioritize completing backfill for the least-recently-synced incomplete hotel
            if ($mode === 'auto' || $mode === 'backfill') {
                $pending = PmsProperty::query()
                    ->where('enabled', true)
                    ->where(function ($q) {
                        $q->where('res_reached_end', false)
                            ->orWhere('chg_reached_end', false);
                    })
                    ->orderByRaw('COALESCE(res_last_synced_at, chg_last_synced_at, "1970-01-01 00:00:00") ASC')
                    ->first();

                if ($pending) {
                    if (!$pending->res_reached_end) {
                        $results[] = $sync->syncMeta($pending, 'reservationdetaileddb', 'backfill', 28);
                    }
                    $elapsed = microtime(true) - $startedAt;
                    if (!$pending->chg_reached_end && $elapsed < 22) {
                        $results[] = $sync->syncMeta($pending, 'chargesdb', 'backfill', 20);
                    }
                    DB::table('pms_sync_logs')->where('created_at', '<', now()->subDays(7))->delete();
                    return response()->json([
                        'ok' => true,
                        'mode' => 'backfill',
                        'property' => $pending->code,
                        'results' => $results,
                    ]);
                }
            }

            // Explicit reconcile or rolling pass
            if ($mode === 'reconcile' || $mode === 'rolling') {
                $target = PmsProperty::query()
                    ->where('enabled', true)
                    ->orderByRaw('COALESCE(res_last_synced_at, "1970-01-01 00:00:00") ASC')
                    ->first();
                if ($target) {
                    $results[] = $sync->syncMeta($target, 'reservationdetaileddb', $mode, 18);
                    if ($mode === 'rolling' && (microtime(true) - $startedAt) < 22) {
                        $results[] = $sync->syncMeta($target, 'chargesdb', 'rolling', 18);
                    }
                }
                return response()->json(['ok' => true, 'mode' => $mode, 'results' => $results]);
            }

            // Delta + rolling pass once every hotel reached 100% history
            $props = PmsProperty::query()->where('enabled', true)->orderBy('code')->get();
            foreach ($props as $prop) {
                if ((microtime(true) - $startedAt) > 20) {
                    break;
                }
                $results[] = $sync->syncMeta($prop, 'reservationdetaileddb', 'delta', 8);
                $results[] = $sync->syncMeta($prop, 'chargesdb', 'delta', 8);
            }

            // Continuously sweep 1 hotel's older pages per tick so edited rates & late status changes stay fresh
            if ($mode === 'auto' && $props->isNotEmpty() && (microtime(true) - $startedAt) < 26) {
                $idxKey = 'pms_cron_rolling_prop_idx';
                $idx = ((int) Cache::get($idxKey, 0)) % $props->count();
                Cache::put($idxKey, ($idx + 1) % $props->count(), now()->addDays(7));
                $sweepProp = $props->values()->get($idx);
                if ($sweepProp) {
                    $results[] = $sync->syncMeta($sweepProp, 'reservationdetaileddb', 'rolling', 10);
                    if ((microtime(true) - $startedAt) < 32) {
                        $results[] = $sync->syncMeta($sweepProp, 'chargesdb', 'rolling', 10);
                    }
                }
            }

            DB::table('pms_sync_logs')->where('created_at', '<', now()->subDays(7))->delete();

            return response()->json(['ok' => true, 'mode' => 'delta+rolling', 'results' => $results]);
        } finally {
            optional($lock)->release();
        }
    }
}
