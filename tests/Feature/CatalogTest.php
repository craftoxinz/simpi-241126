<?php

use App\Enums\BookingStatus;
use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use Inertia\Testing\AssertableInertia as Assert;

test('guests can browse the public catalog without logging in and never see inactive equipment', function () {
    $tents = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);

    $active = Equipment::factory()->for($tents)->create([
        'name' => 'Tenda Dome 4P',
        'price_per_day' => 55000,
        'is_active' => true,
    ]);
    EquipmentUnit::factory()->count(2)->for($active)->create([
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);
    EquipmentUnit::factory()->for($active)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);

    Equipment::factory()->for($tents)->create([
        'name' => 'Tenda Nonaktif',
        'is_active' => false,
    ]);

    $deleted = Equipment::factory()->for($tents)->create([
        'name' => 'Tenda Dihapus',
        'is_active' => true,
    ]);
    $deleted->delete();

    $response = $this->get(route('catalog.index'));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/index')
            ->where('auth.user', null)
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $active->id)
            ->where('equipment.data.0.operational_units', 2)
            ->where('equipment.data.0.available_units', 2)
            ->where('equipment.data.0.condition_summary', 'Kondisi baik')
            ->missing('equipment.data.0.purchase_price'),
        );
});

test('public catalog supports search, category, availability, and price sorting filters', function () {
    $tents = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);
    $carriers = Category::factory()->create(['name' => 'Ransel Gunung', 'slug' => 'carrier']);

    $cheapTent = Equipment::factory()->for($tents)->create([
        'name' => 'Tenda Ultralight 2P',
        'description' => 'Tenda ringan dua orang untuk pendakian cepat.',
        'specifications' => 'Frame Alloy 7001, Waterproof 3000mm',
        'price_per_day' => 30000,
        'is_active' => true,
        'created_at' => now()->subDays(2),
    ]);
    EquipmentUnit::factory()->for($cheapTent)->create(['status' => EquipmentUnitStatus::Available]);

    $expensiveTent = Equipment::factory()->for($tents)->create([
        'name' => 'Tenda Expedition 4P',
        'description' => 'Tenda ekspedisi empat orang tahan angin.',
        'specifications' => 'Frame Fiberglass, Double Layer',
        'price_per_day' => 85000,
        'is_active' => true,
        'created_at' => now()->subDay(),
    ]);
    EquipmentUnit::factory()->for($expensiveTent)->create(['status' => EquipmentUnitStatus::Available]);

    $outOfStockTent = Equipment::factory()->for($tents)->create([
        'name' => 'Tenda Kosong 3P',
        'description' => 'Tenda dome tiga orang.',
        'specifications' => 'Single Layer',
        'price_per_day' => 45000,
        'is_active' => true,
        'created_at' => now()->subDays(3),
    ]);
    EquipmentUnit::factory()->for($outOfStockTent)->create(['status' => EquipmentUnitStatus::Maintenance]);

    $carrier = Equipment::factory()->for($carriers)->create([
        'name' => 'Daypack Consina 60L',
        'description' => 'Carrier ergonomis untuk perjalanan multi-hari.',
        'specifications' => 'Cordura Nylon, Raincover Included',
        'price_per_day' => 40000,
        'is_active' => true,
        'created_at' => now(),
    ]);
    EquipmentUnit::factory()->for($carrier)->create(['status' => EquipmentUnitStatus::Available]);

    $this->get(route('catalog.index', [
        'category' => 'tenda',
        'availability' => 'available',
        'sort' => 'price_desc',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/index')
            ->has('equipment.data', 2)
            ->where('equipment.data.0.id', $expensiveTent->id)
            ->where('equipment.data.1.id', $cheapTent->id),
        );

    $this->get(route('catalog.index', [
        'category' => 'tenda',
        'availability' => 'available',
        'sort' => 'name_desc',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', 'name_desc')
            ->has('equipment.data', 2)
            ->where('equipment.data.0.id', $cheapTent->id)
            ->where('equipment.data.1.id', $expensiveTent->id),
        );

    $this->get(route('catalog.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', null)
            ->has('equipment.data', 4)
            ->where('equipment.data.0.id', $carrier->id)
            ->where('equipment.data.1.id', $expensiveTent->id)
            ->where('equipment.data.2.id', $cheapTent->id)
            ->where('equipment.data.3.id', $outOfStockTent->id),
        );

    $this->get(route('catalog.index', ['sort' => 'latest']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', 'latest')
            ->has('equipment.data', 4)
            ->where('equipment.data.0.id', $carrier->id),
        );

    $this->get(route('catalog.index', [
        'category' => 'tenda',
        'availability' => 'available',
        'sort' => 'name',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('filters.sort', 'name')
            ->has('equipment.data', 2)
            ->where('equipment.data.0.id', $expensiveTent->id)
            ->where('equipment.data.1.id', $cheapTent->id),
        );

    $this->get(route('catalog.index', ['search' => 'Consina']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $carrier->id),
        );

    $this->get(route('catalog.index', ['search' => 'Alloy 7001']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $cheapTent->id),
        );

    $this->get(route('catalog.index', ['search' => 'Ransel']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $carrier->id),
        );
});

test('public catalog calculates date-range availability and filters out fully booked items', function () {
    $equipment = Equipment::factory()->create(['is_active' => true]);
    EquipmentUnit::factory()->count(2)->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    $start = now()->addDays(5)->toDateString();
    $end = now()->addDays(7)->toDateString();

    $booking = Booking::factory()->create([
        'start_date' => $start,
        'end_date' => $end,
        'status' => BookingStatus::Accepted,
    ]);
    BookingItem::factory()->for($booking)->for($equipment)->create([
        'quantity' => 2,
    ]);

    $this->get(route('catalog.index', [
        'start_date' => $start,
        'end_date' => $end,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('rentalDurationDays', 2)
            ->where('dateError', null)
            ->where('equipment.data.0.available_units', 0),
        );

    $this->get(route('catalog.index', [
        'start_date' => $start,
        'end_date' => $end,
        'availability' => 'available',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 0),
        );

    $nonOverlappingStart = now()->addDays(10)->toDateString();
    $nonOverlappingEnd = now()->addDays(12)->toDateString();

    $this->get(route('catalog.index', [
        'start_date' => $nonOverlappingStart,
        'end_date' => $nonOverlappingEnd,
        'availability' => 'available',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 1)
            ->where('equipment.data.0.available_units', 2),
        );
});

test('public catalog prioritizes available equipment ahead of sold-out items with and without date ranges', function () {
    $category = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);

    $olderAvailable = Equipment::factory()->for($category)->create([
        'name' => 'Tenda Tersedia Lama',
        'price_per_day' => 60000,
        'is_active' => true,
        'created_at' => now()->subDays(2),
    ]);
    EquipmentUnit::factory()->for($olderAvailable)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    $newerMaintenance = Equipment::factory()->for($category)->create([
        'name' => 'Tenda Maintenance Baru',
        'price_per_day' => 20000,
        'is_active' => true,
        'created_at' => now(),
    ]);
    EquipmentUnit::factory()->for($newerMaintenance)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);

    $this->get(route('catalog.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 2)
            ->where('equipment.data.0.id', $olderAvailable->id)
            ->where('equipment.data.1.id', $newerMaintenance->id),
        );

    $this->get(route('catalog.index', ['sort' => 'price_asc']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 2)
            ->where('equipment.data.0.id', $olderAvailable->id)
            ->where('equipment.data.1.id', $newerMaintenance->id),
        );

    $newerBookedOnDate = Equipment::factory()->for($category)->create([
        'name' => 'Tenda Penuh Di Tanggal Ini',
        'price_per_day' => 30000,
        'is_active' => true,
        'created_at' => now()->addMinute(),
    ]);
    EquipmentUnit::factory()->for($newerBookedOnDate)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    $start = now()->addDays(5)->toDateString();
    $end = now()->addDays(7)->toDateString();

    $booking = Booking::factory()->create([
        'start_date' => $start,
        'end_date' => $end,
        'status' => BookingStatus::Accepted,
    ]);
    BookingItem::factory()->for($booking)->for($newerBookedOnDate)->create([
        'quantity' => 1,
    ]);

    $this->get(route('catalog.index', [
        'start_date' => $start,
        'end_date' => $end,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('equipment.data', 3)
            ->where('equipment.data.0.id', $olderAvailable->id)
            ->where('equipment.data.0.available_units', 1)
            ->where('equipment.data.1.id', $newerBookedOnDate->id)
            ->where('equipment.data.1.available_units', 0)
            ->where('equipment.data.2.id', $newerMaintenance->id)
            ->where('equipment.data.2.available_units', 0),
        );
});

test('public catalog gracefully returns a date validation error for invalid hotel date ranges', function () {
    $sameDay = now()->addDays(3)->toDateString();

    $this->get(route('catalog.index', [
        'start_date' => $sameDay,
        'end_date' => $sameDay,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('rentalDurationDays', null)
            ->where('dateError', 'Tanggal selesai harus setelah tanggal mulai (minimal 1 hari sewa).'),
        );
});

test('guests can view equipment detail with ordered gallery photos and live date-range stock', function () {
    $category = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);

    $equipment = Equipment::factory()->for($category)->create([
        'name' => 'Tenda Pro 4P',
        'slug' => 'tenda-pro-4p',
        'is_active' => true,
    ]);

    $primaryPlaceholder = 'data:image/webp;base64,UklGRhYAAABXRUJQVlA4TAoAAAAvAAAAEAcQERGIiP4HAA==';

    EquipmentPhoto::factory()->for($equipment)->create([
        'path' => 'equipment/secondary.jpg',
        'sort_order' => 0,
        'is_primary' => false,
    ]);
    $primaryPhoto = EquipmentPhoto::factory()->for($equipment)->create([
        'path' => 'equipment/primary.jpg',
        'placeholder_data_url' => $primaryPlaceholder,
        'sort_order' => 1,
        'is_primary' => true,
    ]);

    EquipmentUnit::factory()->count(3)->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);

    $related = Equipment::factory()->for($category)->create(['is_active' => true]);
    EquipmentPhoto::factory()->for($related)->primary()->create([
        'placeholder_data_url' => $primaryPlaceholder,
    ]);
    EquipmentUnit::factory()->for($related)->create(['status' => EquipmentUnitStatus::Available]);

    $start = now()->addDays(4)->toDateString();
    $end = now()->addDays(6)->toDateString();

    $booking = Booking::factory()->create([
        'start_date' => $start,
        'end_date' => $end,
        'status' => BookingStatus::Pending,
    ]);
    BookingItem::factory()->for($booking)->for($equipment)->create(['quantity' => 1]);

    $this->get(route('catalog.show', [
        'equipment' => $equipment->slug,
        'start_date' => $start,
        'end_date' => $end,
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/show')
            ->where('equipment.id', $equipment->id)
            ->where('equipment.operational_units', 3)
            ->where('equipment.available_units', 2)
            ->where('equipment.photos.0.id', $primaryPhoto->id)
            ->where('equipment.photos.0.placeholder', $primaryPlaceholder)
            ->where('rentalDurationDays', 2)
            ->has('relatedEquipment', 1)
            ->where('relatedEquipment.0.id', $related->id)
            ->where('relatedEquipment.0.primary_photo_placeholder', $primaryPlaceholder),
        );
});

test('inactive or soft-deleted equipment returns 404 on public catalog detail page', function () {
    $inactive = Equipment::factory()->create(['is_active' => false]);
    $deleted = Equipment::factory()->create(['is_active' => true]);
    $deleted->delete();

    $this->get(route('catalog.show', $inactive->slug))->assertNotFound();
    $this->get(route('catalog.show', $deleted->slug))->assertNotFound();
});
