<?php

use App\Enums\UserRole;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\StaffController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'landing')->name('home');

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
            Route::inertia('dasbor', 'staff/dashboard/warehouse')->name('dashboard');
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
