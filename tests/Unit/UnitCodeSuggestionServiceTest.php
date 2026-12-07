<?php

use App\Services\UnitCodeSuggestionService;

test('unit code suggestion returns null when equipment has no existing units', function () {
    $service = new UnitCodeSuggestionService;

    expect($service->suggestFromCodes([]))->toBe([
        'suggested_unit_code' => null,
        'latest_unit_code' => null,
    ]);
});

test('unit code suggestion increments highest trailing number and preserves zero padding', function (
    array $existingCodes,
    ?string $expectedSuggested,
    ?string $expectedLatest,
) {
    $service = new UnitCodeSuggestionService;

    expect($service->suggestFromCodes($existingCodes))->toBe([
        'suggested_unit_code' => $expectedSuggested,
        'latest_unit_code' => $expectedLatest,
    ]);
})->with([
    'sequential three-digit codes' => [
        ['TENT-EGR-001', 'TENT-EGR-002', 'TENT-EGR-003'],
        'TENT-EGR-004',
        'TENT-EGR-003',
    ],
    'out-of-order codes pick maximum number' => [
        ['TENT-EGR-001', 'TENT-EGR-005', 'TENT-EGR-002'],
        'TENT-EGR-006',
        'TENT-EGR-005',
    ],
    'rollover within padding width' => [
        ['CARR-CNS-099'],
        'CARR-CNS-100',
        'CARR-CNS-099',
    ],
    'rollover expanding beyond padding width' => [
        ['CARR-CNS-999'],
        'CARR-CNS-1000',
        'CARR-CNS-999',
    ],
    'follows newest prefix when naming convention changed' => [
        ['OLD-010', 'TENT-NH-001', 'TENT-NH-002'],
        'TENT-NH-003',
        'TENT-NH-002',
    ],
    'ignores non-numeric codes when no numeric pattern exists' => [
        ['TENT-ALPHA', 'TENT-BETA'],
        null,
        null,
    ],
]);

test('unit code suggestion skips globally reserved codes', function () {
    $service = new UnitCodeSuggestionService;

    $result = $service->suggestFromCodes(
        ['TENT-EGR-001'],
        ['TENT-EGR-002' => true, 'TENT-EGR-003' => true],
    );

    expect($result)->toBe([
        'suggested_unit_code' => 'TENT-EGR-004',
        'latest_unit_code' => 'TENT-EGR-001',
    ]);
});

test('unit code suggestion returns null when next candidate exceeds maximum length', function () {
    $service = new UnitCodeSuggestionService;
    $prefix = str_repeat('A', 49);

    expect($service->suggestFromCodes([$prefix.'9']))->toBe([
        'suggested_unit_code' => null,
        'latest_unit_code' => $prefix.'9',
    ]);
});
