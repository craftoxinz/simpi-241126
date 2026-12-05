<?php

namespace Database\Seeders;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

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
                'palette' => ['#064e3b', '#047857', '#d1fae5'],
                'badge' => 'TENDA • 4 ORANG',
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
                'palette' => ['#134e4a', '#0f766e', '#ccfbf1'],
                'badge' => 'ULTRALIGHT • 2 ORANG',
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
                'palette' => ['#1e3a8a', '#1d4ed8', '#dbeafe'],
                'badge' => 'CARRIER • 60 LITER',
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
                'palette' => ['#78350f', '#b45309', '#fef3c7'],
                'badge' => 'MEMASAK • 2-3 ORANG',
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
                'palette' => ['#312e81', '#4338ca', '#e0e7ff'],
                'badge' => 'TIDUR & MATRAS • 1 ORANG',
                'units' => [
                    ['unit_code' => 'SLBG-PLR-001', 'purchase_price' => 185000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'SLBG-PLR-002', 'purchase_price' => 185000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                    ['unit_code' => 'SLBG-PLR-003', 'purchase_price' => 185000, 'status' => EquipmentUnitStatus::Available, 'unit_condition' => EquipmentUnitCondition::Good],
                ],
            ],
        ];

        $categories = Category::query()->pluck('id', 'slug');
        $disk = Storage::disk('public');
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
                        'is_active' => true,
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

            $variants = [
                ['suffix' => '1', 'subtitle' => 'Tampak Utama', 'sort_order' => 0, 'is_primary' => true],
                ['suffix' => '2', 'subtitle' => 'Detail Perlengkapan', 'sort_order' => 1, 'is_primary' => false],
            ];

            foreach ($variants as $variant) {
                $path = "equipment-photos/dummy/{$item['slug']}-{$variant['suffix']}.svg";

                if (! $disk->exists($path)) {
                    $disk->put(
                        $path,
                        $this->buildDummySvg(
                            title: $item['name'],
                            badge: $item['badge'],
                            subtitle: $variant['subtitle'],
                            palette: $item['palette'],
                        ),
                    );
                }

                EquipmentPhoto::query()->updateOrCreate(
                    [
                        'equipment_id' => $equipment->id,
                        'path' => $path,
                    ],
                    [
                        'sort_order' => $variant['sort_order'],
                        'is_primary' => $variant['is_primary'],
                    ],
                );
            }
        }
    }

    /**
     * Build a clean camping-themed SVG placeholder image for seeded equipment.
     *
     * @param  array{0: string, 1: string, 2: string}  $palette
     */
    private function buildDummySvg(string $title, string $badge, string $subtitle, array $palette): string
    {
        [$bgStart, $bgEnd, $accent] = $palette;
        $safeTitle = htmlspecialchars($title, ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $safeBadge = htmlspecialchars($badge, ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $safeSubtitle = htmlspecialchars($subtitle, ENT_XML1 | ENT_QUOTES, 'UTF-8');

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-label="{$safeTitle}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{$bgStart}"/>
      <stop offset="100%" stop-color="{$bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <circle cx="660" cy="110" r="140" fill="{$accent}" fill-opacity="0.10"/>
  <circle cx="130" cy="490" r="180" fill="{$accent}" fill-opacity="0.08"/>
  <path d="M0 470 L180 340 L340 450 L540 290 L800 460 L800 600 L0 600 Z" fill="#000000" fill-opacity="0.18"/>
  <g transform="translate(330, 155)" fill="none" stroke="{$accent}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M70 10 L130 120 L10 120 Z" fill="{$accent}" fill-opacity="0.16"/>
    <path d="M70 10 L70 120"/>
    <path d="M52 120 L70 82 L88 120"/>
  </g>
  <rect x="240" y="310" width="320" height="36" rx="18" fill="{$accent}" fill-opacity="0.18"/>
  <text x="400" y="333" text-anchor="middle" fill="{$accent}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14" font-weight="700" letter-spacing="1.4">{$safeBadge}</text>
  <text x="400" y="395" text-anchor="middle" fill="#ffffff" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="28" font-weight="700">{$safeTitle}</text>
  <text x="400" y="434" text-anchor="middle" fill="{$accent}" fill-opacity="0.9" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="500">{$safeSubtitle} • SIMPI Dummy</text>
</svg>
SVG;
    }
}
