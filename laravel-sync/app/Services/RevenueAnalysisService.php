<?php

namespace App\Services;

use App\Models\PmsProperty;
use Carbon\CarbonImmutable;

/**
 * Computes Revenue Analysis directly from synced MySQL tables in <100ms
 * using shared PmsReportSupport helpers.
 */
class RevenueAnalysisService
{
    public function __construct(private readonly PmsReportSupport $support) {}

    public function build(PmsProperty $property, ?string $startDate = null, ?string $endDate = null): array
    {
        $range = $this->support->resolveDayRange($property, $startDate, $endDate);
        $periodStart = $range['periodStart'];
        $periodEnd = $range['periodEnd'];
        $dayList = $range['dayList'];
        $periodNights = $range['periodNights'];
        $hiddenTypes = $property->hidden_room_types;

        $inv = $this->support->collectPhysicalInventory($property);
        $allRoomTypes = $inv['allRoomTypes'];
        $allPhysicalRooms = $inv['allPhysicalRooms'];
        $roomsByType = $inv['roomsByType'];

        $loaded = $this->support->loadPeriodReservationsAndCharges($property, $periodStart, $periodEnd, false);
        $overlapReservations = $loaded['overlapReservations'];
        $charges = $loaded['charges'];
        $resById = $loaded['resById'];

        $activeResList = [];
        foreach ($overlapReservations as $r) {
            $rt = trim((string) $r->roomtype) ?: 'Standard';
            $rm = trim((string) $r->roomno);
            if ($this->support->isHiddenRoomType($rt, $rm, $hiddenTypes)) {
                continue;
            }
            if ($this->support->isInactiveState((int) $r->state)) {
                continue;
            }
            $activeResList[] = $r;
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

        foreach ($charges as $c) {
            $cd = (string) $c->chargedate;
            if (!isset($dailyStats[$cd])) {
                continue;
            }
            $resId = (int) $c->reservation_id;
            $linkedRes = $resId > 0 ? ($resById[$resId] ?? null) : null;

            if ($linkedRes && $this->support->isInactiveState((int) $linkedRes->state)) {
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
                $this->support->isHiddenRoomType($rt, '', $hiddenTypes) ||
                ($rawProduct === '' && $linkedRes && $this->support->isHiddenRoomType((string) $linkedRes->roomtype, $linkedRm, $hiddenTypes))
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
            if ($this->support->hasValidRoomNumber($linkedRm)) {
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
                $hasValidRoom = $this->support->hasValidRoomNumber($rm);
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

        return $this->support->wrapReportResponse($property, $rows);
    }
}
