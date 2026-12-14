<?php

namespace App\Http\Controllers;

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CollateralStatus;
use App\Enums\DownPaymentStatus;
use App\Enums\EquipmentUnitStatus;
use App\Models\Booking;
use App\Models\EquipmentUnit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CashierDashboardController extends Controller
{
    /**
     * Display the actionable operational cashier dashboard (FR-05.2, FR-05.3).
     */
    public function __invoke(Request $request): Response
    {
        Gate::authorize('viewAny', Booking::class);

        $today = today()->toDateString();

        $rawStatusCounts = Booking::query()
            ->toBase()
            ->select('status')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(static fn (mixed $count): int => (int) $count)
            ->all();

        $overdueBookings = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', '<', $today)
            ->with('user:id,name')
            ->orderBy('end_date')
            ->limit(5)
            ->get();

        $overdueCount = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', '<', $today)
            ->count();

        $cancelRequestedBookings = Booking::query()
            ->where('status', BookingStatus::CancelRequested->value)
            ->with('user:id,name')
            ->latest('updated_at')
            ->limit(5)
            ->get();

        $pendingVerificationBookings = Booking::query()
            ->where('status', BookingStatus::Pending->value)
            ->whereHas('downPayment', static fn ($query) => $query->where('status', DownPaymentStatus::PendingVerification->value))
            ->with('user:id,name')
            ->latest('updated_at')
            ->limit(5)
            ->get();

        $unsettledReturnedBookings = Booking::query()
            ->where('status', BookingStatus::Returned->value)
            ->where(static function ($query): void {
                $query->where('payment_status', BookingPaymentStatus::Unsettled->value)
                    ->orWhereHas('collateral', static fn ($q) => $q->where('status', CollateralStatus::Received->value));
            })
            ->with(['user:id,name', 'collateral:id,booking_id,status'])
            ->latest('returned_at')
            ->limit(5)
            ->get();

        $actionQueue = collect()
            ->concat($overdueBookings->map(static fn (Booking $b): array => [
                'id' => $b->id,
                'invoice_no' => $b->invoice_no,
                'customer_name' => $b->user->name,
                'reason_label' => 'Terlambat dikembalikan',
                'action_label' => 'Proses Kembali',
                'action_type' => 'return_scan',
                'tone' => 'destructive',
            ]))
            ->concat($cancelRequestedBookings->map(static fn (Booking $b): array => [
                'id' => $b->id,
                'invoice_no' => $b->invoice_no,
                'customer_name' => $b->user->name,
                'reason_label' => 'Pengajuan pembatalan menunggu keputusan',
                'action_label' => 'Tinjau Batal',
                'action_type' => 'detail',
                'tone' => 'warning',
            ]))
            ->concat($pendingVerificationBookings->map(static fn (Booking $b): array => [
                'id' => $b->id,
                'invoice_no' => $b->invoice_no,
                'customer_name' => $b->user->name,
                'reason_label' => 'Bukti transfer DP siap diverifikasi',
                'action_label' => 'Verifikasi DP',
                'action_type' => 'detail',
                'tone' => 'info',
            ]))
            ->concat($unsettledReturnedBookings->map(static fn (Booking $b): array => [
                'id' => $b->id,
                'invoice_no' => $b->invoice_no,
                'customer_name' => $b->user->name,
                'reason_label' => $b->payment_status !== BookingPaymentStatus::Settled
                    ? 'Menunggu pelunasan akhir'
                    : 'Jaminan KTP belum dikembalikan',
                'action_label' => 'Selesaikan',
                'action_type' => 'detail',
                'tone' => 'warning',
            ]))
            ->take(8)
            ->values()
            ->all();

        $todayPickups = Booking::query()
            ->where('status', BookingStatus::Accepted->value)
            ->whereDate('start_date', $today)
            ->with(['user:id,name', 'collateral:id,booking_id,status'])
            ->withSum('items', 'quantity')
            ->orderBy('id')
            ->get()
            ->map(static fn (Booking $b): array => [
                'id' => $b->id,
                'invoice_no' => $b->invoice_no,
                'customer_name' => $b->user->name,
                'total_units' => (int) ($b->items_sum_quantity ?? 0),
                'has_collateral' => $b->collateral?->status === CollateralStatus::Received,
            ])
            ->values()
            ->all();

        $todayReturns = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', $today)
            ->with('user:id,name')
            ->withSum('items', 'quantity')
            ->orderBy('id')
            ->get()
            ->map(static fn (Booking $b): array => [
                'id' => $b->id,
                'invoice_no' => $b->invoice_no,
                'customer_name' => $b->user->name,
                'total_units' => (int) ($b->items_sum_quantity ?? 0),
            ])
            ->values()
            ->all();

        $rentedUnitsCount = EquipmentUnit::query()
            ->where('status', EquipmentUnitStatus::Rented->value)
            ->count();

        return Inertia::render('staff/dashboard/cashier', [
            'metrics' => [
                'pending_count' => $rawStatusCounts[BookingStatus::Pending->value] ?? 0,
                'cancel_requested_count' => $rawStatusCounts[BookingStatus::CancelRequested->value] ?? 0,
                'accepted_count' => $rawStatusCounts[BookingStatus::Accepted->value] ?? 0,
                'active_count' => $rawStatusCounts[BookingStatus::Active->value] ?? 0,
                'overdue_count' => $overdueCount,
                'pickups_today_count' => count($todayPickups),
                'returns_today_count' => count($todayReturns),
                'rented_units_count' => $rentedUnitsCount,
            ],
            'actionQueue' => $actionQueue,
            'todaySchedule' => [
                'pickups' => $todayPickups,
                'returns' => $todayReturns,
            ],
        ]);
    }
}
