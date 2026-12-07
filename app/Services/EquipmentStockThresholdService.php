<?php

namespace App\Services;

class EquipmentStockThresholdService
{
    public const float FLEET_BUFFER_RATIO = 0.25;

    public const int DEMAND_WINDOW_DAYS = 30;

    public const float OPERATIONAL_CYCLE_DAYS = 2.0;

    public const float SERVICE_LEVEL_Z = 1.28;

    /**
     * Evaluate stock readiness using a hybrid Fleet Availability Buffer (25%)
     * and Demand-Driven Safety Stock / Reorder Point (ROP) over the last 30 days.
     *
     * @param  list<int>  $dailyOutflows  Outgoing unit counts per active calendar day within the 30-day window.
     * @return array{
     *     stock_status: 'out_of_stock'|'low_stock'|'healthy',
     *     threshold: int,
     *     threshold_source: 'demand'|'fleet_buffer',
     *     fleet_buffer: int,
     *     demand_rop: int,
     *     outflow_30d: int,
     *     availability_ratio: float
     * }
     */
    public function evaluate(int $operationalUnits, int $availableUnits, array $dailyOutflows = []): array
    {
        $operationalUnits = max(0, $operationalUnits);
        $availableUnits = max(0, min($availableUnits, $operationalUnits));

        $outflow30d = 0;
        $sumSquares = 0.0;

        foreach ($dailyOutflows as $rawCount) {
            $count = max(0, $rawCount);
            $outflow30d += $count;
            $sumSquares += $count * $count;
        }

        $fleetBuffer = $operationalUnits > 0
            ? max(1, (int) ceil($operationalUnits * self::FLEET_BUFFER_RATIO))
            : 1;

        $demandRop = 0;

        if ($outflow30d > 0) {
            $meanDaily = $outflow30d / self::DEMAND_WINDOW_DAYS;
            $variance = max(0.0, ($sumSquares / self::DEMAND_WINDOW_DAYS) - ($meanDaily * $meanDaily));
            $stdDev = sqrt($variance);

            $demandRop = (int) ceil(
                ($meanDaily * self::OPERATIONAL_CYCLE_DAYS)
                + (self::SERVICE_LEVEL_Z * $stdDev * sqrt(self::OPERATIONAL_CYCLE_DAYS)),
            );
        }

        $availabilityRatio = $operationalUnits > 0
            ? round(($availableUnits / $operationalUnits) * 100, 1)
            : 0.0;

        if ($availableUnits === 0) {
            if ($operationalUnits >= 2) {
                $threshold = min($operationalUnits - 1, max($fleetBuffer, $demandRop));
                $thresholdSource = $demandRop > $fleetBuffer ? 'demand' : 'fleet_buffer';
            } else {
                $threshold = 1;
                $thresholdSource = 'fleet_buffer';
            }

            return [
                'stock_status' => 'out_of_stock',
                'threshold' => $threshold,
                'threshold_source' => $thresholdSource,
                'fleet_buffer' => $fleetBuffer,
                'demand_rop' => $demandRop,
                'outflow_30d' => $outflow30d,
                'availability_ratio' => 0.0,
            ];
        }

        if ($operationalUnits === 1) {
            return [
                'stock_status' => 'healthy',
                'threshold' => 0,
                'threshold_source' => 'fleet_buffer',
                'fleet_buffer' => 1,
                'demand_rop' => $demandRop,
                'outflow_30d' => $outflow30d,
                'availability_ratio' => 100.0,
            ];
        }

        $threshold = min($operationalUnits - 1, max($fleetBuffer, $demandRop));
        $thresholdSource = $demandRop > $fleetBuffer ? 'demand' : 'fleet_buffer';
        $stockStatus = $availableUnits <= $threshold ? 'low_stock' : 'healthy';

        return [
            'stock_status' => $stockStatus,
            'threshold' => $threshold,
            'threshold_source' => $thresholdSource,
            'fleet_buffer' => $fleetBuffer,
            'demand_rop' => $demandRop,
            'outflow_30d' => $outflow30d,
            'availability_ratio' => $availabilityRatio,
        ];
    }
}
