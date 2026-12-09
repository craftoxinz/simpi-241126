<?php

use App\Enums\UserRole;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\EquipmentController;
use App\Http\Controllers\EquipmentPhotoController;
use App\Http\Controllers\EquipmentUnitController;
use App\Http\Controllers\EquipmentUnitMovementController;
use App\Http\Controllers\EquipmentUnitQrController;
use App\Http\Controllers\InventoryLogController;
use App\Http\Controllers\LandingController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\WarehouseDashboardController;
use Illuminate\Support\Facades\Route;

Route::get('/', LandingController::class)->name('home');
Route::get('katalog', [CatalogController::class, 'index'])->name('catalog.index');
Route::get('katalog/{equipment:slug}', [CatalogController::class, 'show'])->name('catalog.show');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::prefix('admin')
        ->name('admin.')
        ->middleware('role:'.UserRole::Admin->value)
        ->group(function () {
            Route::inertia('dasbor', 'admin/dashboard')->name('dashboard');
        });

    Route::prefix('kelola')->group(function () {
        Route::prefix('kategori')
            ->name('categories.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::WarehouseStaff->value)
            ->group(function () {
                Route::get('/', [CategoryController::class, 'index'])->name('index');
                Route::post('/', [CategoryController::class, 'store'])->name('store');
                Route::put('{category}', [CategoryController::class, 'update'])->name('update');
                Route::delete('{category}', [CategoryController::class, 'destroy'])->name('destroy');
            });

        Route::prefix('inventaris')
            ->name('equipment.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::WarehouseStaff->value)
            ->scopeBindings()
            ->group(function () {
                Route::get('/', [EquipmentController::class, 'index'])->name('index');
                Route::post('/', [EquipmentController::class, 'store'])->name('store');
                Route::get('{equipment:slug}', [EquipmentController::class, 'show'])->name('show');
                Route::put('{equipment}', [EquipmentController::class, 'update'])->name('update');
                Route::delete('{equipment}', [EquipmentController::class, 'destroy'])->name('destroy');

                Route::post('{equipment}/unit', [EquipmentUnitController::class, 'store'])->name('units.store');
                Route::put('{equipment}/unit/{unit}', [EquipmentUnitController::class, 'update'])->name('units.update');
                Route::delete('{equipment}/unit/{unit}', [EquipmentUnitController::class, 'destroy'])->name('units.destroy');
                Route::post('{equipment}/unit/{unit}/mutasi', [EquipmentUnitMovementController::class, 'store'])->name('units.movements.store');

                Route::post('{equipment}/foto', [EquipmentPhotoController::class, 'store'])->name('photos.store');
                Route::patch('{equipment}/foto/urutan', [EquipmentPhotoController::class, 'reorder'])->name('photos.reorder');
                Route::patch('{equipment}/foto/{photo}/utama', [EquipmentPhotoController::class, 'setPrimary'])->name('photos.set-primary');
                Route::delete('{equipment}/foto/{photo}', [EquipmentPhotoController::class, 'destroy'])->name('photos.destroy');
            });

        Route::prefix('unit-fisik')
            ->name('equipment-units.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::WarehouseStaff->value)
            ->group(function () {
                Route::get('/', [EquipmentUnitController::class, 'index'])->name('index');
                Route::get('{unit}/qr', [EquipmentUnitQrController::class, 'show'])->name('qr.show');
                Route::get('{unit}/qr/unduh', [EquipmentUnitQrController::class, 'download'])->name('qr.download');
            });

        Route::get('cetak-label-qr', [EquipmentUnitQrController::class, 'print'])
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::WarehouseStaff->value)
            ->name('equipment-units.qr.print');

        Route::prefix('log-inventaris')
            ->name('inventory-logs.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::WarehouseStaff->value.','.UserRole::Cashier->value)
            ->group(function () {
                Route::get('/', [InventoryLogController::class, 'index'])->name('index');
            });

        Route::prefix('akun-staf')
            ->name('staff.')
            ->middleware('role:'.UserRole::OwnerManager->value)
            ->group(function () {
                Route::get('/', [StaffController::class, 'index'])->name('index');
                Route::post('/', [StaffController::class, 'store'])->name('store');
                Route::put('{staff}', [StaffController::class, 'update'])->name('update');
                Route::patch('{staff}/status', [StaffController::class, 'toggleStatus'])->name('toggle-status');
            });
    });

    Route::prefix('petugas-gudang')
        ->name('staff.warehouse.')
        ->middleware('role:'.UserRole::WarehouseStaff->value)
        ->group(function () {
            Route::get('dasbor', WarehouseDashboardController::class)->name('dashboard');
        });

    Route::prefix('kasir')
        ->name('staff.cashier.')
        ->middleware('role:'.UserRole::Cashier->value)
        ->group(function () {
            Route::inertia('dasbor', 'staff/dashboard/cashier')->name('dashboard');
        });

    Route::prefix('pemilik')
        ->name('staff.owner.')
        ->middleware('role:'.UserRole::OwnerManager->value)
        ->group(function () {
            Route::inertia('dasbor', 'staff/dashboard/owner')->name('dashboard');
        });

    Route::prefix('penyewa')
        ->name('customer.')
        ->middleware('role:'.UserRole::Customer->value)
        ->group(function () {
            Route::inertia('dasbor', 'customer/dashboard')->name('dashboard');
        });
});

require __DIR__.'/settings.php';
