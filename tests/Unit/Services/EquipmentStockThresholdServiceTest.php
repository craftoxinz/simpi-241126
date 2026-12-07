<?php

use App\Services\EquipmentStockThresholdService;

test('marks zero available units as out of stock regardless of fleet size', function () {
    $service = new EquipmentStockThresholdService;

    $noUnits = $service->evaluate(operationalUnits: 0, availableUnits: 0);
    $depletedFleet = $service->evaluate(operationalUnits: 4, availableUnits: 0);

    expect($noUnits['stock_status'])->toBe('out_of_stock')
        ->and($noUnits['threshold'])->toBe(1)
        ->and($noUnits['availability_ratio'])->toBe(0.0)
        ->and($depletedFleet['stock_status'])->toBe('out_of_stock')
        ->and($depletedFleet['threshold'])->toBe(1)
        ->and($depletedFleet['threshold_source'])->toBe('fleet_buffer')
        ->and($depletedFleet['availability_ratio'])->toBe(0.0);
});

test('treats a single-unit exclusive fleet with one unit available as healthy', function () {
    $service = new EquipmentStockThresholdService;

    $result = $service->evaluate(operationalUnits: 1, availableUnits: 1, dailyOutflows: [1, 1, 1]);

    expect($result['stock_status'])->toBe('healthy')
        ->and($result['threshold'])->toBe(0)
        ->and($result['availability_ratio'])->toBe(100.0);
});

test('uses 25 percent fleet availability buffer during cold start without outflow history', function (int $fleet, int $available, string $expectedStatus, int $expectedThreshold) {
    $service = new EquipmentStockThresholdService;

    $result = $service->evaluate(operationalUnits: $fleet, availableUnits: $available);

    expect($result['stock_status'])->toBe($expectedStatus)
        ->and($result['threshold'])->toBe($expectedThreshold)
        ->and($result['threshold_source'])->toBe('fleet_buffer')
        ->and($result['outflow_30d'])->toBe(0);
})->with([
    'fleet 2 with 1 available -> low stock (buffer 1)' => [2, 1, 'low_stock', 1],
    'fleet 2 with 2 available -> healthy (buffer 1)' => [2, 2, 'healthy', 1],
    'fleet 4 with 1 available -> low stock (buffer 1)' => [4, 1, 'low_stock', 1],
    'fleet 4 with 2 available -> healthy (buffer 1)' => [4, 2, 'healthy', 1],
    'fleet 5 with 2 available -> low stock (buffer 2)' => [5, 2, 'low_stock', 2],
    'fleet 5 with 3 available -> healthy (buffer 2)' => [5, 3, 'healthy', 2],
    'fleet 8 with 2 available -> low stock (buffer 2)' => [8, 2, 'low_stock', 2],
    'fleet 12 with 3 available -> low stock (buffer 3)' => [12, 3, 'low_stock', 3],
    'fleet 12 with 4 available -> healthy (buffer 3)' => [12, 4, 'healthy', 3],
]);

test('escalates threshold via demand ROP when 30-day outgoing demand exceeds 25 percent fleet buffer', function () {
    $service = new EquipmentStockThresholdService;

    // Fleet of 8 has a 25% buffer of 2, but heavy 30-day outflow spikes demand ROP above 2
    $dailyOutflows = array_fill(0, 15, 2); // 30 outgoing units across 15 active days
    $result = $service->evaluate(operationalUnits: 8, availableUnits: 3, dailyOutflows: $dailyOutflows);

    expect($result['fleet_buffer'])->toBe(2)
        ->and($result['demand_rop'])->toBeGreaterThan(2)
        ->and($result['threshold'])->toBe($result['demand_rop'])
        ->and($result['threshold_source'])->toBe('demand')
        ->and($result['outflow_30d'])->toBe(30)
        ->and($result['stock_status'])->toBe('low_stock');
});

test('caps hybrid threshold at operational fleet minus one so 100 percent available fleet is never low stock', function () {
    $service = new EquipmentStockThresholdService;

    // Extreme outflow history would calculate ROP > fleet size, but full availability stays healthy
    $result = $service->evaluate(
        operationalUnits: 4,
        availableUnits: 4,
        dailyOutflows: array_fill(0, 20, 4),
    );

    expect($result['threshold'])->toBe(3)
        ->and($result['threshold_source'])->toBe('demand')
        ->and($result['stock_status'])->toBe('healthy')
        ->and($result['availability_ratio'])->toBe(100.0);
});
