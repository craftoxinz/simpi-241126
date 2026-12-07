<?php

namespace Database\Seeders;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Illuminate\Database\Seeder;

class EquipmentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $items = [
            [
                'category_slug' => 'tenda',
                'name' => 'Tenda Dome Eiger 4 Orang',
                'slug' => 'tenda-dome-eiger-4-orang',
                'description' => 'Tenda dome double layer tahan angin dan hujan, cocok untuk berkemah di Lembang maupun Ciwidey.',
                'specifications' => "Dimensi: 210 x 240 x 135 cm\nFlysheet: Polyester 210T PU 3000mm\nFrame: Fiberglass 8.5 mm\nBerat: 3.4 kg",
                'capacity' => '4 orang',
                'price_per_day' => 55000,
                'units' => [
                    ['unit_code' => 'TENT-EGR-001', 'purchase_price' => 1450000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'TENT-EGR-002', 'purchase_price' => 1450000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    [
                        'unit_code' => 'TENT-EGR-003',
                        'purchase_price' => 1450000,
                        'status' => EquipmentUnitStatus::Maintenance,
                        'unit_condition' => EquipmentUnitCondition::MinorDamage,
                        'notes' => 'Resleting pintu luar sedikit seret, sedang diservis di penjahit outdoor',
                    ],
                ],
            ],
            [
                'category_slug' => 'tenda',
                'name' => 'Tenda Ultralight Naturehike Cloud Up 2',
                'slug' => 'tenda-ultralight-naturehike-cloud-up-2',
                'description' => 'Tenda ultralight ringkas dengan frame aluminium 7001, ideal untuk pendakian ringan.',
                'specifications' => "Dimensi: 210 x 125 x 100 cm\nMaterial: 20D Nylon Silicone\nFrame: 7001 Aluminium Alloy\nBerat: 1.7 kg",
                'capacity' => '2 orang',
                'price_per_day' => 65000,
                'units' => [
                    ['unit_code' => 'TENT-NH-001', 'purchase_price' => 1850000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'TENT-NH-002', 'purchase_price' => 1850000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                ],
            ],
            [
                'category_slug' => 'carrier-dan-tas',
                'name' => 'Carrier Consina Tarebbi 60L',
                'slug' => 'carrier-consina-tarebbi-60l',
                'description' => 'Tas gunung berkapasitas 60 liter dengan backsystem nyaman dan rain cover bawaan.',
                'specifications' => "Kapasitas: 60 Liter\nMaterial: Polyester 600D & Cordura\nTermasuk rain cover",
                'capacity' => '60 liter',
                'price_per_day' => 35000,
                'units' => [
                    ['unit_code' => 'CARR-CNS-001', 'purchase_price' => 780000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'CARR-CNS-002', 'purchase_price' => 780000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                ],
            ],
            [
                'category_slug' => 'memasak',
                'name' => 'Kompor Portable Windproof + Nesting Set',
                'slug' => 'kompor-portable-windproof-nesting-set',
                'description' => 'Paket kompor lipat tahan angin bersama panci nesting aluminium untuk 2–3 orang.',
                'specifications' => "Material panci: Hard Anodized Aluminium\nBahan bakar: Gas kaleng hi-cook\nTermasuk tas jaring",
                'capacity' => '2–3 orang',
                'price_per_day' => 25000,
                'units' => [
                    ['unit_code' => 'COOK-KMP-001', 'purchase_price' => 320000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'COOK-KMP-002', 'purchase_price' => 320000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                ],
            ],
            [
                'category_slug' => 'tidur-dan-matras',
                'name' => 'Sleeping Bag Polar Bulu Hangat',
                'slug' => 'sleeping-bag-polar-bulu-hangat',
                'description' => 'Sleeping bag lapisan polar tebal untuk menjaga suhu tubuh di udara dingin pegunungan.',
                'specifications' => "Ukuran: 205 x 75 cm\nSuhu nyaman: 10°C – 15°C\nLapisan dalam: Polar fleece",
                'capacity' => '1 orang',
                'price_per_day' => 15000,
                'units' => [
                    ['unit_code' => 'SLBG-PLR-001', 'purchase_price' => 185000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'SLBG-PLR-002', 'purchase_price' => 185000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'SLBG-PLR-003', 'purchase_price' => 185000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                ],
            ],
        ];

        $categories = Category::query()->pluck('id', 'slug');
        $staff = User::query()
            ->whereIn('role', [
                UserRole::WarehouseStaff->value,
                UserRole::OwnerManager->value,
                UserRole::Admin->value,
            ])
            ->orderBy('id')
            ->first();

        foreach ($items as $item) {
            $categoryId = $categories->get($item['category_slug']);

            if ($categoryId === null) {
                continue;
            }

            $equipment = Equipment::query()->updateOrCreate(
                ['slug' => $item['slug']],
                [
                    'category_id' => $categoryId,
                    'name' => $item['name'],
                    'description' => $item['description'],
                    'specifications' => $item['specifications'],
                    'capacity' => $item['capacity'],
                    'price_per_day' => $item['price_per_day'],
                    'is_active' => true,
                ],
            );

            foreach ($item['units'] as $unitData) {
                $unit = EquipmentUnit::query()->updateOrCreate(
                    ['unit_code' => $unitData['unit_code']],
                    [
                        'equipment_id' => $equipment->id,
                        'status' => $unitData['status'],
                        'unit_condition' => $unitData['unit_condition'],
                        'purchase_price' => $unitData['purchase_price'],
                        'notes' => $unitData['notes'] ?? null,
                    ],
                );

                if ($staff !== null && ! $unit->events()->exists()) {
                    UnitEvent::query()->create([
                        'equipment_unit_id' => $unit->id,
                        'type' => UnitEventType::StockIn,
                        'direction' => UnitEventType::StockIn->direction(),
                        'unit_condition' => EquipmentUnitCondition::Good,
                        'notes' => 'Pencatatan stok awal gudang',
                        'staff_id' => $staff->id,
                        'created_at' => now()->subDays(3),
                    ]);

                    if ($unitData['status'] === EquipmentUnitStatus::Maintenance) {
                        UnitEvent::query()->create([
                            'equipment_unit_id' => $unit->id,
                            'type' => UnitEventType::MaintenanceOut,
                            'direction' => UnitEventType::MaintenanceOut->direction(),
                            'unit_condition' => $unitData['unit_condition'],
                            'notes' => $unit->notes ?? 'Dikirim untuk perawatan rutin',
                            'staff_id' => $staff->id,
                            'created_at' => now()->subDay(),
                        ]);
                    }
                }
            }
        }
    }
}
