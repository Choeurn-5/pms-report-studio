<?php

namespace App\Services;

use App\Models\PmsProperty;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Shared inventory, hidden-room, state, and sync metadata helpers for
 * RevenueAnalysisService and HistoryForecastService.
 */
class PmsReportSupport
{
    public function isDefaultHiddenRoomType(string $roomType, string $roomNo = ''): bool
    {
        $rt = trim($roomType);
        $rm = trim($roomNo);
        if ($rt === '' || preg_match('/^unknown[-_\s]/i', $rt)) {
            return true;
        }
        if (preg_match('/desk\s*folio|virtual|house\s*use|paymaster|connecting\s*room|meeting\s*room|conference|banquet\s*hall|day\s*use/i', $rt)) {
            return true;
        }
        if (preg_match('/^df\d*$/i', $rm) || preg_match('/^desk\s*folio/i', $rm)) {
            return true;
        }
        return false;
    }

    /**
     * @param array<int, string>|null $hiddenRoomTypes
     */
    public function isHiddenRoomType(string $roomType, string $roomNo = '', ?array $hiddenRoomTypes = null): bool
    {
        $rt = trim($roomType);
        $rm = trim($roomNo);
        if (preg_match('/^unknown[-_\s]/i', $rt)) {
            return true;
        }
        if ($hiddenRoomTypes !== null) {
            $hiddenSet = [];
            foreach ($hiddenRoomTypes as $item) {
                $k = strtolower(trim((string) $item));
                if ($k !== '') {
                    $hiddenSet[$k] = true;
                }
            }
            if (isset($hiddenSet[strtolower($rt)])) {
                return true;
            }
            if (preg_match('/^df\d*$/i', $rm) && isset($hiddenSet['desk folio'])) {
                return true;
            }
            return false;
        }
        return $this->isDefaultHiddenRoomType($rt, $rm);
    }

    public function hasValidRoomNumber(string $roomNo): bool
    {
        $rm = trim($roomNo);
        return $rm !== '' && $rm !== '-' && $rm !== '—';
    }

    public function isRetiredRoomNumber(string $roomNo): bool
    {
        $rm = trim($roomNo);
        if (!$this->hasValidRoomNumber($rm)) {
            return false;
        }
        if (preg_match('/^\d+\s*[-+]\s*\d+$/', $rm)) {
            return true;
        }
        return (bool) preg_match('/(^|[\s\-_\/])(old|deleted?|to\s+be\s+delete\w*|retired|inactive|closed)([\s\-_\/]|$)/i', $rm);
    }

    public function isInactiveState(int $state): bool
    {
        return $state === 3 || $state === 4 || $state === 5 || $state < 0 || $state > 2;
    }

    /**
     * @return array{periodStart: string, periodEnd: string, today: string, dayList: array<int, string>, periodNights: int}
     */
    public function resolveDayRange(PmsProperty $property, ?string $startDate = null, ?string $endDate = null): array
    {
        $tz = $property->timezone ?: 'Asia/Phnom_Penh';
        $today = CarbonImmutable::now($tz)->format('Y-m-d');
        $rawStart = $startDate ?: ($endDate ?: $today);
        $rawEnd = $endDate ?: $rawStart;
        $periodStart = $rawStart <= $rawEnd ? $rawStart : $rawEnd;
        $periodEnd = $rawStart <= $rawEnd ? $rawEnd : $rawStart;

        $dayList = [];
        $cursor = CarbonImmutable::createFromFormat('Y-m-d', $periodStart, 'UTC');
        $endObj = CarbonImmutable::createFromFormat('Y-m-d', $periodEnd, 'UTC');
        while ($cursor->lessThanOrEqualTo($endObj) && count($dayList) < 400) {
            $dayList[] = $cursor->format('Y-m-d');
            $cursor = $cursor->addDay();
        }
        if (empty($dayList)) {
            $dayList[] = $today;
        }

        return [
            'periodStart' => $periodStart,
            'periodEnd' => $periodEnd,
            'today' => $today,
            'dayList' => $dayList,
            'periodNights' => count($dayList),
        ];
    }

    /**
     * @return array{allRoomTypes: array<string, bool>, allPhysicalRooms: array<string, bool>, roomsByType: array<string, array<string, bool>>}
     */
    public function collectPhysicalInventory(PmsProperty $property): array
    {
        $hiddenTypes = $property->hidden_room_types;
        $inventoryRows = DB::table('pms_reservations')
            ->where('property_id', $property->id)
            ->select(['state', 'roomtype', 'roomno', 'cindate'])
            ->get();

        $roomTypeVotes = [];
        $allPhysicalRooms = [];
        $allRoomTypes = [];

        foreach ($inventoryRows as $r) {
            $inactive = $this->isInactiveState((int) $r->state);
            $rt = trim((string) $r->roomtype) ?: 'Standard';
            $rm = trim((string) $r->roomno);
            if ($this->isHiddenRoomType($rt, $rm, $hiddenTypes)) {
                continue;
            }
            $allRoomTypes[$rt] = true;
            if ($this->hasValidRoomNumber($rm) && !$this->isRetiredRoomNumber($rm)) {
                $allPhysicalRooms[$rm] = true;
                $cin = (string) ($r->cindate ?? '');
                if (!isset($roomTypeVotes[$rm][$rt])) {
                    $roomTypeVotes[$rm][$rt] = ['weight' => 0, 'latestCin' => ''];
                }
                $roomTypeVotes[$rm][$rt]['weight'] += $inactive ? 1 : 10;
                if ($cin > $roomTypeVotes[$rm][$rt]['latestCin']) {
                    $roomTypeVotes[$rm][$rt]['latestCin'] = $cin;
                }
            }
        }

        $roomsByType = [];
        foreach ($roomTypeVotes as $rm => $votes) {
            $bestRt = '';
            $bestWeight = -1;
            $bestCin = '';
            foreach ($votes as $rt => $v) {
                if ($v['latestCin'] > $bestCin || ($v['latestCin'] === $bestCin && $v['weight'] > $bestWeight)) {
                    $bestRt = $rt;
                    $bestWeight = $v['weight'];
                    $bestCin = $v['latestCin'];
                }
            }
            if ($bestRt !== '') {
                $roomsByType[$bestRt][$rm] = true;
            }
        }

        return [
            'allRoomTypes' => $allRoomTypes,
            'allPhysicalRooms' => $allPhysicalRooms,
            'roomsByType' => $roomsByType,
        ];
    }

    /**
     * Load active overlapping reservations + charges + extra charge-linked reservations for period.
     *
     * @return array{overlapReservations: \Illuminate\Support\Collection, charges: \Illuminate\Support\Collection, resById: array<int, object>}
     */
    public function loadPeriodReservationsAndCharges(
        PmsProperty $property,
        string $periodStart,
        string $periodEnd,
        bool $netRoomRateOnly = false
    ): array {
        $overlapReservations = DB::table('pms_reservations')
            ->where('property_id', $property->id)
            ->whereNotNull('cindate')
            ->whereNotNull('coutdate')
            ->where('cindate', '<=', $periodEnd)
            ->where('coutdate', '>=', $periodStart)
            ->get();

        $chargesQuery = DB::table('pms_charges')
            ->where('property_id', $property->id)
            ->whereBetween('chargedate', [$periodStart, $periodEnd]);

        if ($netRoomRateOnly) {
            $chargesQuery->whereRaw('LOWER(typeofcharge) = ?', ['roomrates']);
        } else {
            $chargesQuery->whereRaw('LOWER(typeofcharge) LIKE ?', ['%roomrate%']);
        }
        $charges = $chargesQuery->get();

        $resById = [];
        foreach ($overlapReservations as $r) {
            $rid = (int) $r->res_id;
            if ($rid > 0) {
                $resById[$rid] = $r;
            }
        }

        $neededIds = [];
        foreach ($charges as $c) {
            $rid = (int) $c->reservation_id;
            if ($rid > 0 && !isset($resById[$rid])) {
                $neededIds[$rid] = true;
            }
        }

        if (!empty($neededIds)) {
            foreach (array_chunk(array_keys($neededIds), 500) as $idChunk) {
                $extras = DB::table('pms_reservations')
                    ->where('property_id', $property->id)
                    ->whereIn('res_id', $idChunk)
                    ->get();
                foreach ($extras as $ex) {
                    $resById[(int) $ex->res_id] = $ex;
                }
            }
        }

        return [
            'overlapReservations' => $overlapReservations,
            'charges' => $charges,
            'resById' => $resById,
        ];
    }

    /**
     * @param array<int, array<string, mixed>> $rows
     */
    public function wrapReportResponse(PmsProperty $property, array $rows): array
    {
        $resCount = (int) DB::table('pms_reservations')->where('property_id', $property->id)->count();
        $chgCount = (int) DB::table('pms_charges')->where('property_id', $property->id)->count();

        return [
            'rows' => $rows,
            'pagesFetched' => 0,
            'totalRawRows' => $resCount + $chgCount,
            'truncated' => !$property->res_reached_end || !$property->chg_reached_end,
            'fetchedAt' => now()->toIso8601String(),
            'source' => 'mysql_sync',
            'syncStatus' => [
                'resCount' => $resCount,
                'chgCount' => $chgCount,
                'resReachedEnd' => (bool) $property->res_reached_end,
                'chgReachedEnd' => (bool) $property->chg_reached_end,
                'oldestResDay' => $property->res_oldest_created,
                'oldestChgDay' => $property->chg_oldest_created,
                'resLastSyncedAt' => $property->res_last_synced_at?->toIso8601String(),
                'chgLastSyncedAt' => $property->chg_last_synced_at?->toIso8601String(),
            ],
        ];
    }
}
