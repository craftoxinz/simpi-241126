<?php

use App\Enums\UserRole;
use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\BookingDownPaymentProofController;
use App\Http\Controllers\CashierDashboardController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\Customer\CustomerBookingCancellationController;
use App\Http\Controllers\Customer\CustomerBookingController;
use App\Http\Controllers\Customer\CustomerBookingDownPaymentController;
use App\Http\Controllers\Customer\CustomerBookingReviewController;
use App\Http\Controllers\Customer\CustomerCheckoutController;
use App\Http\Controllers\EquipmentController;
use App\Http\Controllers\EquipmentPhotoController;
use App\Http\Controllers\EquipmentUnitController;
use App\Http\Controllers\EquipmentUnitMovementController;
use App\Http\Controllers\EquipmentUnitQrController;
use App\Http\Controllers\InventoryLogController;
use App\Http\Controllers\LandingController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OwnerDashboardController;
use App\Http\Controllers\Staff\BookingCancellationDecisionController;
use App\Http\Controllers\Staff\BookingChargeController;
use App\Http\Controllers\Staff\BookingCollateralController;
use App\Http\Controllers\Staff\BookingController as StaffBookingController;
use App\Http\Controllers\Staff\BookingDecisionController;
use App\Http\Controllers\Staff\BookingSettlementController;
use App\Http\Controllers\Staff\CustomerController as StaffCustomerController;
use App\Http\Controllers\Staff\FinancialRecordController as StaffFinancialRecordController;
use App\Http\Controllers\Staff\FinancialReportController as StaffFinancialReportController;
use App\Http\Controllers\Staff\QrScannerController;
use App\Http\Controllers\Staff\ReviewController as StaffReviewController;
use App\Http\Controllers\Staff\StoreSettingsController as StaffStoreSettingsController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\WarehouseDashboardController;
use Illuminate\Support\Facades\Route;

Route::get('/', LandingController::class)->name('home');
Route::get('katalog', [CatalogController::class, 'index'])->name('catalog.index');
Route::get('katalog/{equipment:slug}', [CatalogController::class, 'show'])->name('catalog.show');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::prefix('notifikasi')
        ->name('notifications.')
        ->group(function () {
            Route::patch('baca-semua', [NotificationController::class, 'markAllAsRead'])->name('read-all');
            Route::patch('{notification}/baca', [NotificationController::class, 'markAsRead'])->name('read');
        });
    Route::prefix('admin')
        ->name('admin.')
        ->middleware('role:'.UserRole::Admin->value)
        ->group(function () {
            Route::get('dasbor', AdminDashboardController::class)->name('dashboard');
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

        Route::prefix('pesanan')
            ->name('staff.bookings.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::Cashier->value)
            ->group(function () {
                Route::get('/', [StaffBookingController::class, 'index'])->name('index');
                Route::get('{booking:invoice_no}', [StaffBookingController::class, 'show'])->name('show');
                Route::post('{booking:invoice_no}/terima', [BookingDecisionController::class, 'accept'])->name('accept');
                Route::post('{booking:invoice_no}/tolak', [BookingDecisionController::class, 'reject'])->name('reject');
                Route::post('{booking:invoice_no}/pembatalan/setujui', [BookingCancellationDecisionController::class, 'approve'])->name('cancellation.approve');
                Route::post('{booking:invoice_no}/pembatalan/tolak', [BookingCancellationDecisionController::class, 'reject'])->name('cancellation.reject');
                Route::post('{booking:invoice_no}/jaminan-ktp', [BookingCollateralController::class, 'store'])->name('collateral.store');
                Route::post('{booking:invoice_no}/jaminan-ktp/kembalikan', [BookingCollateralController::class, 'returnCollateral'])->name('collateral.return');
                Route::post('{booking:invoice_no}/biaya-tambahan', [BookingChargeController::class, 'store'])->name('charges.store');
                Route::post('{booking:invoice_no}/biaya-tambahan/{charge}/bayar', [BookingChargeController::class, 'pay'])->name('charges.pay');
                Route::delete('{booking:invoice_no}/biaya-tambahan/{charge}', [BookingChargeController::class, 'destroy'])->name('charges.destroy');
                Route::post('{booking:invoice_no}/pelunasan', [BookingSettlementController::class, 'store'])->name('settlement.store');
            });

        Route::prefix('scan-qr')
            ->name('staff.scanner.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::Cashier->value)
            ->group(function () {
                Route::get('/', [QrScannerController::class, 'index'])->name('index');
                Route::get('cari-unit', [QrScannerController::class, 'lookup'])->name('lookup');
                Route::post('serah-terima', [QrScannerController::class, 'handover'])->name('handover');
                Route::post('pengembalian', [QrScannerController::class, 'returnUnit'])->name('return');
            });

        Route::prefix('pelanggan')
            ->name('staff.customers.')
            ->middleware('role:'.UserRole::OwnerManager->value.','.UserRole::Cashier->value)
            ->group(function () {
                Route::get('/', [StaffCustomerController::class, 'index'])->name('index');
                Route::get('{customer}', [StaffCustomerController::class, 'show'])->name('show');
            });

        Route::prefix('ulasan')
            ->name('staff.reviews.')
            ->middleware('role:'.UserRole::OwnerManager->value)
            ->group(function () {
                Route::get('/', [StaffReviewController::class, 'index'])->name('index');
                Route::patch('{review}/visibilitas', [StaffReviewController::class, 'toggleVisibility'])->name('toggle-visibility');
            });

        Route::prefix('keuangan')
            ->name('staff.finances.')
            ->middleware('role:'.UserRole::OwnerManager->value)
            ->group(function () {
                Route::get('/', [StaffFinancialRecordController::class, 'index'])->name('index');
                Route::post('/', [StaffFinancialRecordController::class, 'store'])->name('store');
                Route::get('laporan', [StaffFinancialReportController::class, 'index'])->name('report');
                Route::get('laporan/ekspor-pdf', [StaffFinancialReportController::class, 'exportPdf'])->name('report.export-pdf');
                Route::get('laporan/ekspor-excel', [StaffFinancialReportController::class, 'exportExcel'])->name('report.export-excel');
                Route::put('{financialRecord}', [StaffFinancialRecordController::class, 'update'])->name('update');
                Route::delete('{financialRecord}', [StaffFinancialRecordController::class, 'destroy'])->name('destroy');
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

        Route::prefix('pengaturan-toko')
            ->name('staff.store-settings.')
            ->middleware('role:'.UserRole::OwnerManager->value)
            ->group(function () {
                Route::get('/', [StaffStoreSettingsController::class, 'edit'])->name('edit');
                Route::put('/', [StaffStoreSettingsController::class, 'update'])->name('update');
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
            Route::get('dasbor', CashierDashboardController::class)->name('dashboard');
        });

    Route::prefix('pemilik')
        ->name('staff.owner.')
        ->middleware('role:'.UserRole::OwnerManager->value)
        ->group(function () {
            Route::get('dasbor', OwnerDashboardController::class)->name('dashboard');
        });

    Route::prefix('penyewa')
        ->name('customer.')
        ->middleware('role:'.UserRole::Customer->value)
        ->group(function () {
            Route::get('checkout', [CustomerCheckoutController::class, 'show'])->name('checkout.show');
            Route::post('checkout/pratinjau', [CustomerCheckoutController::class, 'preview'])->name('checkout.preview');
            Route::post('checkout', [CustomerCheckoutController::class, 'store'])->name('checkout.store');

            Route::get('pesanan', [CustomerBookingController::class, 'index'])->name('bookings.index');
            Route::get('pesanan/{booking:invoice_no}', [CustomerBookingController::class, 'show'])->name('bookings.show');
            Route::post('pesanan/{booking:invoice_no}/bukti-dp', [CustomerBookingDownPaymentController::class, 'store'])->name('bookings.down-payment.store');
            Route::post('pesanan/{booking:invoice_no}/batal', [CustomerBookingCancellationController::class, 'cancel'])->name('bookings.cancel');
            Route::post('pesanan/{booking:invoice_no}/ajukan-batal', [CustomerBookingCancellationController::class, 'request'])->name('bookings.request-cancellation');
            Route::post('pesanan/{booking:invoice_no}/ulasan/{bookingItem}', [CustomerBookingReviewController::class, 'store'])->name('bookings.reviews.store');
        });

    Route::get('pesanan/{booking:invoice_no}/bukti-dp', [BookingDownPaymentProofController::class, 'show'])
        ->name('bookings.down-payment-proof');
});

require __DIR__.'/settings.php';
