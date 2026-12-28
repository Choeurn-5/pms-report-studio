<?php

namespace App\Services;

use App\Models\PmsProperty;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Exact PHP mirror of src/lib/datasets.ts buildRevenueAnalysisRows()
 * computing 100% accurate Revenue Analysis from synced MySQL tables in <100ms.
 */
class RevenueAnalysisService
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

    public function isRetiredRoomNumber(string $roomNo): bool
    {
        $rm = trim($roomNo);
        if ($rm === '' || $rm === '-' || $rm === '—') {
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

    public function build(PmsProperty $property, ?string $startDate = null, ?string $endDate = null): array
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
        $periodNights = count($dayList);
        $hiddenTypes = $property->hidden_room_types;

        // 1. Load room inventory votes from all synced reservations for this property
        $inventoryRows = DB::table('pms_reservations')
            ->where('property_id', $property->id)
            ->select(['res_id', 'state', 'roomtype', 'roomno', 'cindate'])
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
            // Include all non-hidden, non-retired physical rooms in capacity ("Total Room"),
            // matching InnGenius. Cancelled (5), No-Show (4), and Blocked/OOO (3) are strictly
            // excluded from Rented and Revenue below.
            $allRoomTypes[$rt] = true;
            $validRoom = $rm !== '' && $rm !== '-' && $rm !== '—';
            if ($validRoom && !$this->isRetiredRoomNumber($rm)) {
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

        // Assign each physical room to exactly one room type (prevents double counting on renames)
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

        // 2. Load active overlapping reservations for period + linked reservations for charges
        $overlapReservations = DB::table('pms_reservations')
            ->where('property_id', $property->id)
            ->whereNotNull('cindate')
            ->whereNotNull('coutdate')
            ->where('cindate', '<=', $periodEnd)
            ->where('coutdate', '>=', $periodStart)
            ->get();

        $charges = DB::table('pms_charges')
            ->where('property_id', $property->id)
            ->whereBetween('chargedate', [$periodStart, $periodEnd])
            ->whereRaw('LOWER(typeofcharge) LIKE ?', ['%roomrate%'])
            ->get();

        $neededResIds = [];
        foreach ($charges as $c) {
            $rid = (int) $c->reservation_id;
            if ($rid > 0) {
                $neededResIds[$rid] = true;
            }
        }

        $resById = [];
        $activeResList = [];
        foreach ($overlapReservations as $r) {
            $rid = (int) $r->res_id;
            if ($rid > 0) {
                $resById[$rid] = $r;
            }
            $rt = trim((string) $r->roomtype) ?: 'Standard';
            $rm = trim((string) $r->roomno);
            if ($this->isHiddenRoomType($rt, $rm, $hiddenTypes)) {
                continue;
            }
            if ($this->isInactiveState((int) $r->state)) {
                continue;
            }
            $activeResList[] = $r;
        }

        $missingIds = array_values(array_diff(array_keys($neededResIds), array_keys($resById)));
        if (!empty($missingIds)) {
            foreach (array_chunk($missingIds, 500) as $idChunk) {
                $extras = DB::table('pms_reservations')
                    ->where('property_id', $property->id)
                    ->whereIn('res_id', $idChunk)
                    ->get();
                foreach ($extras as $ex) {
                    $resById[(int) $ex->res_id] = $ex;
                }
            }
        }

        $typeStats = [];
        foreach (array_keys($allRoomTypes) as $rt) {
            $typeStats[$rt] = ['rented' => 0, 'revenue' => 0.0, 'maxDaily' => 0];
        }
        $dailyStats = [];
        foreach ($dayList as $d) {
            $dailyStats[$d] = ['rented' => 0, 'revenue' => 0.0];
        }

        $dayRentedByTypeMap = [];
        $hasChargeForResDay = [];
        $hasChargeForRoomDay = [];

        // 3. Primary source matching InnGenius Revenue Analysis: every non-hidden active roomRates line
        foreach ($charges as $c) {
            $cd = (string) $c->chargedate;
            if (!isset($dailyStats[$cd])) {
                continue;
            }
            $resId = (int) $c->reservation_id;
            $linkedRes = $resId > 0 ? ($resById[$resId] ?? null) : null;

            // Never count Cancelled (5), No-Show (4), or Blocked/OOO (3)
            if ($linkedRes && $this->isInactiveState((int) $linkedRes->state)) {
                if ($resId > 0) {
                    $hasChargeForResDay["{$resId}|{$cd}"] = true;
                }
                continue;
            }

            $rawProduct = trim((string) $c->product);
            $rt = $rawProduct !== ''
                ? $rawProduct
                : ($linkedRes ? (trim((string) $linkedRes->roomtype) ?: 'Standard') : 'Standard');
            $linkedRm = $linkedRes ? trim((string) $linkedRes->roomno) : '';

            if (
                $this->isHiddenRoomType($rt, '', $hiddenTypes) ||
                ($rawProduct === '' && $linkedRes && $this->isHiddenRoomType((string) $linkedRes->roomtype, $linkedRm, $hiddenTypes))
            ) {
                if ($resId > 0) {
                    $hasChargeForResDay["{$resId}|{$cd}"] = true;
                }
                continue;
            }

            $amt = (float) $c->amount;
            $allRoomTypes[$rt] = true;
            if ($resId > 0) {
                $hasChargeForResDay["{$resId}|{$cd}"] = true;
            }
            if ($linkedRm !== '' && $linkedRm !== '-' && $linkedRm !== '—') {
                $hasChargeForRoomDay["{$linkedRm}|{$cd}"] = true;
            }

            if (!isset($typeStats[$rt])) {
                $typeStats[$rt] = ['rented' => 0, 'revenue' => 0.0, 'maxDaily' => 0];
            }
            $typeStats[$rt]['rented'] += 1;
            $typeStats[$rt]['revenue'] += $amt;

            $dayRentedByTypeMap[$cd][$rt] = ($dayRentedByTypeMap[$cd][$rt] ?? 0) + 1;
            $dailyStats[$cd]['rented'] += 1;
            $dailyStats[$cd]['revenue'] += $amt;
        }

        // 4. Fallback for active nights without any synced roomRates charge row yet
        usort($activeResList, function ($a, $b) {
            $rank = fn ($s) => $s === 1 ? 0 : ($s === 2 ? 1 : 2);
            return $rank((int) $a->state) <=> $rank((int) $b->state);
        });

        foreach ($dayList as $d) {
            $seenRoomOnDay = [];
            foreach ($activeResList as $r) {
                $cin = (string) $r->cindate;
                $cout = (string) $r->coutdate;
                $stays = $cin === $cout ? $d === $cin : ($d >= $cin && $d < $cout);
                if (!$stays) {
                    continue;
                }
                $resId = (int) $r->res_id;
                $rm = trim((string) $r->roomno);
                $hasValidRoom = $rm !== '' && $rm !== '-' && $rm !== '—';
                if ($resId > 0 && isset($hasChargeForResDay["{$resId}|{$d}"])) {
                    continue;
                }
                if ($hasValidRoom && isset($hasChargeForRoomDay["{$rm}|{$d}"])) {
                    continue;
                }
                $dedupeKey = $hasValidRoom ? "rm:{$rm}" : "res:{$resId}";
                if (isset($seenRoomOnDay[$dedupeKey])) {
                    continue;
                }
                $seenRoomOnDay[$dedupeKey] = true;

                $rt = trim((string) $r->roomtype) ?: 'Standard';
                $nightRev = (float) $r->avg_rate;
                if (!isset($typeStats[$rt])) {
                    $typeStats[$rt] = ['rented' => 0, 'revenue' => 0.0, 'maxDaily' => 0];
                }
                $typeStats[$rt]['rented'] += 1;
                $typeStats[$rt]['revenue'] += $nightRev;
                $dayRentedByTypeMap[$d][$rt] = ($dayRentedByTypeMap[$d][$rt] ?? 0) + 1;
                $dailyStats[$d]['rented'] += 1;
                $dailyStats[$d]['revenue'] += $nightRev;
            }

            foreach (($dayRentedByTypeMap[$d] ?? []) as $rt => $cnt) {
                if (isset($typeStats[$rt]) && $cnt > $typeStats[$rt]['maxDaily']) {
                    $typeStats[$rt]['maxDaily'] = $cnt;
                }
            }
        }

        // 5. Compute physical room capacity per type (do not let split charges inflate inventory)
        $roomsCountByType = [];
        $totalPhysicalRooms = 0;
        foreach (array_keys($allRoomTypes) as $rt) {
            $detected = isset($roomsByType[$rt]) ? count($roomsByType[$rt]) : 0;
            $fallbackMax = $typeStats[$rt]['maxDaily'] ?? 0;
            $count = $detected > 0 ? $detected : $fallbackMax;
            if ($count === 0 && ($typeStats[$rt]['rented'] ?? 0) === 0 && ($typeStats[$rt]['revenue'] ?? 0.0) == 0.0) {
                continue;
            }
            $finalCount = max(1, $count);
            $roomsCountByType[$rt] = $finalCount;
            $totalPhysicalRooms += $finalCount;
        }
        $totalPhysicalRooms = max(count($allPhysicalRooms), $totalPhysicalRooms);

        $sortedTypes = array_keys($roomsCountByType);
        usort($sortedTypes, fn ($a, $b) => strnatcasecmp($a, $b));

        $rows = [];
        foreach ($sortedTypes as $rt) {
            $roomsCount = $roomsCountByType[$rt];
            $totalRoom = $roomsCount * $periodNights;
            $rented = $typeStats[$rt]['rented'] ?? 0;
            $available = $totalRoom - $rented;
            $revenue = round($typeStats[$rt]['revenue'] ?? 0.0, 2);
            $adr = $rented > 0 ? round($revenue / $rented, 2) : 0.0;
            $ocp = $totalRoom > 0 ? round(($rented / $totalRoom) * 100, 1) : 0.0;
            $revpar = $totalRoom > 0 ? round($revenue / $totalRoom, 2) : 0.0;

            $rows[] = [
                'section' => 'Room Type Analysis',
                'room_type' => $rt,
                'date' => $periodStart,
                'day_name' => '',
                'rooms_count' => $roomsCount,
                'total_room' => $totalRoom,
                'rented' => $rented,
                'available' => $available,
                'revenue' => $revenue,
                'adr' => $adr,
                'ocp' => $ocp,
                'revpar' => $revpar,
                'nights' => $periodNights,
                'period_start' => $periodStart,
                'period_end' => $periodEnd,
                'physical_rooms' => $totalPhysicalRooms,
            ];
        }

        foreach ($dayList as $d) {
            $totalRoom = $totalPhysicalRooms;
            $rented = $dailyStats[$d]['rented'];
            $available = $totalRoom - $rented;
            $revenue = round($dailyStats[$d]['revenue'], 2);
            $adr = $rented > 0 ? round($revenue / $rented, 2) : 0.0;
            $ocp = $totalRoom > 0 ? round(($rented / $totalRoom) * 100, 1) : 0.0;
            $revpar = $totalRoom > 0 ? round($revenue / $totalRoom, 2) : 0.0;
            $dayName = CarbonImmutable::createFromFormat('Y-m-d', $d, 'UTC')->format('D');

            $rows[] = [
                'section' => 'Daily Analysis',
                'room_type' => '',
                'date' => $d,
                'day_name' => $dayName,
                'rooms_count' => $totalRoom,
                'total_room' => $totalRoom,
                'rented' => $rented,
                'available' => $available,
                'revenue' => $revenue,
                'adr' => $adr,
                'ocp' => $ocp,
                'revpar' => $revpar,
                'nights' => $periodNights,
                'period_start' => $periodStart,
                'period_end' => $periodEnd,
                'physical_rooms' => $totalPhysicalRooms,
            ];
        }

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
