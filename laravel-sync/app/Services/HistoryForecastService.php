<?php

namespace App\Services;

use App\Models\PmsProperty;
use Carbon\CarbonImmutable;

/**
 * Exact PHP mirror of src/lib/datasets.ts buildHistoryForecastRows()
 * computing OPERA-style History & Forecast from synced MySQL tables in <100ms.
 */
class HistoryForecastService
{
    public function __construct(private readonly PmsReportSupport $support) {}

    public function build(PmsProperty $property, ?string $startDate = null, ?string $endDate = null): array
    {
        $tz = $property->timezone ?: 'Asia/Phnom_Penh';
        $today = CarbonImmutable::now($tz)->format('Y-m-d');
        $defaultStart = CarbonImmutable::now($tz)->subDays(14)->format('Y-m-d');
        $defaultEnd = CarbonImmutable::now($tz)->addDays(15)->format('Y-m-d');

        $range = $this->support->resolveDayRange(
            $property,
            $startDate ?: $defaultStart,
            $endDate ?: ($startDate ? $startDate : $defaultEnd)
        );
        $periodStart = $range['periodStart'];
        $periodEnd = $range['periodEnd'];
        $dayList = $range['dayList'];
        $periodNights = $range['periodNights'];
        $hiddenTypes = $property->hidden_room_types;

        $inv = $this->support->collectPhysicalInventory($property);
        $totalPhysicalRooms = count($inv['allPhysicalRooms']);
        $byTypeSum = 0;
        foreach ($inv['roomsByType'] as $rms) {
            $byTypeSum += count($rms);
        }
        $totalPhysicalRooms = max($totalPhysicalRooms, $byTypeSum);

        $loaded = $this->support->loadPeriodReservationsAndCharges($property, $periodStart, $periodEnd, true);
        $overlapReservations = $loaded['overlapReservations'];
        $charges = $loaded['charges'];
        $resById = $loaded['resById'];

        $nonHiddenResList = [];
        $activeResList = [];
        foreach ($overlapReservations as $r) {
            $rt = trim((string) $r->roomtype) ?: 'Standard';
            $rm = trim((string) $r->roomno);
            if ($this->support->isHiddenRoomType($rt, $rm, $hiddenTypes)) {
                continue;
            }
            $nonHiddenResList[] = $r;
            if (!$this->support->isInactiveState((int) $r->state)) {
                $activeResList[] = $r;
            }
        }

        usort($activeResList, function ($a, $b) {
            $rank = fn ($s) => $s === 1 ? 0 : ($s === 2 ? 1 : 2);
            return $rank((int) $a->state) <=> $rank((int) $b->state);
        });

        // Net room revenue per date from roomRates (excluding tax_percentage, inactive states, Day Use)
        $chargeRevByDay = [];
        $hasChargeForResDay = [];
        $hasChargeForRoomDay = [];

        foreach ($charges as $c) {
            $cd = (string) $c->chargedate;
            if ($cd < $periodStart || $cd > $periodEnd) {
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

            if ($linkedRes && (string) ($linkedRes->cindate ?? '') !== '' && $linkedRes->cindate === $linkedRes->coutdate) {
                if ($resId > 0) {
                    $hasChargeForResDay["{$resId}|{$cd}"] = true;
                }
                continue;
            }

            if ($resId > 0) {
                $hasChargeForResDay["{$resId}|{$cd}"] = true;
            }
            if ($this->support->hasValidRoomNumber($linkedRm)) {
                $hasChargeForRoomDay["{$linkedRm}|{$cd}"] = true;
            }

            $chargeRevByDay[$cd] = ($chargeRevByDay[$cd] ?? 0.0) + (float) $c->amount;
        }

        $rows = [];
        foreach ($dayList as $d) {
            $seenStayKeys = [];
            $seenArrKeys = [];
            $seenDepKeys = [];
            $seenDayUseKeys = [];
            $seenOooKeys = [];
            $seenNoShowKeys = [];

            $arrRooms = 0;
            $depRooms = 0;
            $compRooms = 0;
            $houseUse = 0;
            $deductIndiv = 0;
            $nonDedIndiv = 0;
            $deductGroup = 0;
            $nonDedGroup = 0;
            $dayUseRooms = 0;
            $noShowRooms = 0;
            $oooRooms = 0;
            $adlChl = 0;
            $roomRevenue = (float) ($chargeRevByDay[$d] ?? 0.0);

            foreach ($nonHiddenResList as $r) {
                $st = (int) $r->state;
                $cin = (string) ($r->cindate ?? '');
                $cout = (string) ($r->coutdate ?? '');
                if ($cin === '') {
                    continue;
                }
                $resId = (int) $r->res_id;
                $rm = trim((string) $r->roomno);
                $validRm = $this->support->hasValidRoomNumber($rm);
                $dedupeKey = $validRm ? "rm:{$rm}" : "res:{$resId}";

                if ($st === 3) {
                    $effCout = $cout !== '' ? $cout : CarbonImmutable::createFromFormat('Y-m-d', $cin, 'UTC')->addDay()->format('Y-m-d');
                    $onDay = $cin === $effCout ? $d === $cin : ($d >= $cin && $d < $effCout);
                    if ($onDay && !isset($seenOooKeys[$dedupeKey])) {
                        $seenOooKeys[$dedupeKey] = true;
                        $oooRooms += 1;
                    }
                } elseif ($st === 4 && $cin === $d && !isset($seenNoShowKeys["res:{$resId}"])) {
                    $seenNoShowKeys["res:{$resId}"] = true;
                    $noShowRooms += 1;
                }
            }

            foreach ($activeResList as $r) {
                $cin = (string) ($r->cindate ?? '');
                $cout = (string) ($r->coutdate ?? '');
                if ($cin === '' || $cout === '') {
                    continue;
                }
                $resId = (int) $r->res_id;
                $rm = trim((string) $r->roomno);
                $validRm = $this->support->hasValidRoomNumber($rm);
                $dedupeKey = $validRm ? "rm:{$rm}" : "res:{$resId}";

                if ($cin === $cout) {
                    if ($cin === $d && !isset($seenDayUseKeys["res:{$resId}"])) {
                        $seenDayUseKeys["res:{$resId}"] = true;
                        $dayUseRooms += 1;
                    }
                    continue;
                }

                if ($cin === $d && !isset($seenArrKeys[$dedupeKey])) {
                    $seenArrKeys[$dedupeKey] = true;
                    $arrRooms += 1;
                }
                if ($cout === $d && !isset($seenDepKeys["dep:{$resId}"])) {
                    $seenDepKeys["dep:{$resId}"] = true;
                    $depRooms += 1;
                }

                if ($d < $cin || $d >= $cout) {
                    continue;
                }
                if (isset($seenStayKeys[$dedupeKey])) {
                    continue;
                }
                $seenStayKeys[$dedupeKey] = true;

                $src = strtolower(trim((string) ($r->source ?? '')));
                $isComp = (bool) preg_match('/\bcomp\b|complimentary/', $src);
                $isHouse = (bool) preg_match('/house\s*use/', $src);
                $isGroup = ((int) ($r->party ?? 0)) === 1 || ((int) ($r->party_id ?? 0)) > 0;

                if ($isComp) $compRooms += 1;
                if ($isHouse) $houseUse += 1;
                if ($isGroup) $deductGroup += 1;
                else $deductIndiv += 1;

                $adlChl += max(0, (int) ($r->nadult ?? 0) + (int) ($r->nchild ?? 0));

                $hasResChg = $resId > 0 && isset($hasChargeForResDay["{$resId}|{$d}"]);
                $hasRoomChg = $validRm && isset($hasChargeForRoomDay["{$rm}|{$d}"]);
                if (!$hasResChg && !$hasRoomChg && !$isComp && !$isHouse) {
                    $roomRevenue += (float) $r->avg_rate;
                }
            }

            $totalOcc = $deductIndiv + $nonDedIndiv + $deductGroup + $nonDedGroup;
            $denominatorRooms = max($totalOcc, max(0, $totalPhysicalRooms - $oooRooms));
            $occPct = $denominatorRooms > 0 ? round(($totalOcc / $denominatorRooms) * 100, 2) : 0.0;
            $roundedRev = round($roomRevenue, 2);
            $adr = $totalOcc > 0 ? round($roundedRev / $totalOcc, 2) : 0.0;
            $dayName = CarbonImmutable::createFromFormat('Y-m-d', $d, 'UTC')->format('D');

            $rows[] = [
                'section' => $d < $today ? 'History' : 'Forecast',
                'date' => $d,
                'day_name' => $dayName,
                'total_occ' => $totalOcc,
                'arr_rooms' => $arrRooms,
                'comp_rooms' => $compRooms,
                'house_use' => $houseUse,
                'deduct_indiv' => $deductIndiv,
                'non_ded_indiv' => $nonDedIndiv,
                'deduct_group' => $deductGroup,
                'non_ded_group' => $nonDedGroup,
                'occ_pct' => $occPct,
                'room_revenue' => $roundedRev,
                'adr' => $adr,
                'dep_rooms' => $depRooms,
                'day_use_rooms' => $dayUseRooms,
                'no_show_rooms' => $noShowRooms,
                'ooo_rooms' => $oooRooms,
                'adl_chl' => $adlChl,
                'available_rooms' => $denominatorRooms,
                'physical_rooms' => $totalPhysicalRooms,
                'today_ymd' => $today,
                'period_start' => $periodStart,
                'period_end' => $periodEnd,
                'nights' => $periodNights,
            ];
        }

        return $this->support->wrapReportResponse($property, $rows);
    }
}
