<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\DownPaymentStatus;
use App\Enums\EquipmentUnitStatus;
use App\Enums\FinancialRecordType;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\Review;
use App\Models\User;
use Illuminate\Support\Facades\Date;

class AdminDashboardService
{
    /**
     * Build the real-time cross-module supervisory dashboard dataset for Admin.
     *
     * @return array{
     *     metrics: array{
     *         pending_actions_count: int,
     *         overdue_count: int,
     *         fleet_issues_count: int,
     *         maintenance_units_count: int,
     *         out_of_stock_equipment_count: int,
     *         monthly_income: float,
     *         monthly_net_cashflow: float,
     *         active_staff_count: int,
     *         inactive_staff_count: int,
     *         customers_count: int,
     *     },
     *     alerts: list<array{
     *         id: string,
     *         tone: 'destructive'|'warning'|'info',
     *         category: string,
     *         title: string,
     *         description: string,
     *         href: string,
     *         action_label: string,
     *     }>,
     *     userBreakdown: list<array{
     *         role: string,
     *         label: string,
     *         active: int,
     *         inactive: int,
     *         total: int,
     *     }>,
     * }
     */
    public function build(): array
    {
        $today = Date::today()->toImmutable();
        $todayStr = $today->toDateString();

        // 1. Cross-module booking action counters
        $overdueCount = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', '<', $todayStr)
            ->count();

        $cancelRequestedCount = Booking::query()
            ->where('status', BookingStatus::CancelRequested->value)
            ->count();

        $pendingDpVerificationCount = Booking::query()
            ->where('status', BookingStatus::Pending->value)
            ->whereHas('downPayment', static fn ($q) => $q->where('status', DownPaymentStatus::PendingVerification->value))
            ->count();

        $pendingActionsCount = $overdueCount + $cancelRequestedCount + $pendingDpVerificationCount;

        // 2. Fleet health counters
        $maintenanceUnitsCount = EquipmentUnit::query()
            ->where('status', EquipmentUnitStatus::Maintenance->value)
            ->count();

        $outOfStockEquipmentCount = Equipment::query()
            ->where('is_active', true)
            ->whereDoesntHave('units', static fn ($q) => $q->where('status', EquipmentUnitStatus::Available->value))
            ->count();

        $fleetIssuesCount = $maintenanceUnitsCount + $outOfStockEquipmentCount;

        // 3. Current month cashflow snapshot
        $monthTotals = FinancialRecord::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->whereDate('transaction_date', '>=', $today->startOfMonth()->toDateString())
            ->whereDate('transaction_date', '<=', $today->endOfMonth()->toDateString())
            ->selectRaw('type, COALESCE(SUM(amount), 0) as total')
            ->groupBy('type')
            ->pluck('total', 'type');

        $monthlyIncome = (float) ($monthTotals->get(FinancialRecordType::Income->value) ?? 0);
        $monthlyExpense = (float) ($monthTotals->get(FinancialRecordType::Expense->value) ?? 0);

        // 4. User breakdown by role
        $userRows = User::query()
            ->toBase()
            ->select('role', 'is_active')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('role', 'is_active')
            ->get();

        $roleStats = [];
        foreach (UserRole::cases() as $role) {
            $roleStats[$role->value] = [
                'role' => $role->value,
                'label' => $role->label(),
                'active' => 0,
                'inactive' => 0,
                'total' => 0,
            ];
        }

        foreach ($userRows as $row) {
            $roleKey = (string) $row->role;
            if (! isset($roleStats[$roleKey])) {
                continue;
            }

            $count = (int) $row->total;
            if ((bool) $row->is_active) {
                $roleStats[$roleKey]['active'] += $count;
            } else {
                $roleStats[$roleKey]['inactive'] += $count;
            }
            $roleStats[$roleKey]['total'] += $count;
        }

        $activeStaffCount = 0;
        $inactiveStaffCount = 0;
        foreach ($roleStats as $roleKey => $stat) {
            if ($roleKey === UserRole::Customer->value) {
                continue;
            }
            $activeStaffCount += $stat['active'];
            $inactiveStaffCount += $stat['inactive'];
        }

        $customersCount = $roleStats[UserRole::Customer->value]['total'];

        // 5. Low-rating visible reviews count (<= 2 stars)
        $lowRatingReviewsCount = Review::query()
            ->where('is_hidden', false)
            ->where('rating', '<=', 2)
            ->count();

        // 6. Build prioritized cross-module alerts (max 6)
        $alerts = [];

        if ($overdueCount > 0) {
            $alerts[] = [
                'id' => 'overdue-bookings',
                'tone' => 'destructive',
                'category' => 'Pesanan',
                'title' => "{$overdueCount} sewa terlambat dikembalikan",
                'description' => 'Perlu segera ditindaklanjuti untuk pengembalian unit dan perhitungan denda.',
                'href' => route('staff.bookings.index', ['status' => 'overdue']),
                'action_label' => 'Lihat Terlambat',
            ];
        }

        if ($cancelRequestedCount > 0) {
            $alerts[] = [
                'id' => 'cancel-requests',
                'tone' => 'warning',
                'category' => 'Pesanan',
                'title' => "{$cancelRequestedCount} pengajuan pembatalan menunggu",
                'description' => 'Tinjau alasan pembatalan penyewa dan putuskan status refund DP.',
                'href' => route('staff.bookings.index', ['status' => 'cancel_requested']),
                'action_label' => 'Tinjau',
            ];
        }

        if ($pendingDpVerificationCount > 0) {
            $alerts[] = [
                'id' => 'pending-dp',
                'tone' => 'info',
                'category' => 'Pesanan',
                'title' => "{$pendingDpVerificationCount} bukti DP menunggu verifikasi",
                'description' => 'Verifikasi bukti transfer DP agar jadwal penyewa segera terkunci.',
                'href' => route('staff.bookings.index', ['status' => 'pending']),
                'action_label' => 'Verifikasi',
            ];
        }

        if ($outOfStockEquipmentCount > 0) {
            $alerts[] = [
                'id' => 'out-of-stock',
                'tone' => 'warning',
                'category' => 'Inventaris',
                'title' => "{$outOfStockEquipmentCount} alat aktif tanpa unit tersedia",
                'description' => 'Stok siap sewa kosong; cek unit keluar atau jadwal perawatan.',
                'href' => route('equipment.index'),
                'action_label' => 'Cek Alat',
            ];
        }

        if ($maintenanceUnitsCount > 0) {
            $alerts[] = [
                'id' => 'maintenance-units',
                'tone' => 'warning',
                'category' => 'Inventaris',
                'title' => "{$maintenanceUnitsCount} unit fisik sedang perawatan",
                'description' => 'Pastikan progres servis tercatat agar unit segera kembali operasional.',
                'href' => route('equipment-units.index', ['status' => EquipmentUnitStatus::Maintenance->value]),
                'action_label' => 'Lihat Unit',
            ];
        }

        if ($lowRatingReviewsCount > 0) {
            $alerts[] = [
                'id' => 'low-reviews',
                'tone' => 'info',
                'category' => 'Ulasan',
                'title' => "{$lowRatingReviewsCount} ulasan rating rendah (≤ 2 bintang)",
                'description' => 'Tinjau umpan balik penyewa atau moderasi bila melanggar ketentuan.',
                'href' => route('staff.reviews.index', ['visibility' => 'visible']),
                'action_label' => 'Moderasi',
            ];
        }

        return [
            'metrics' => [
                'pending_actions_count' => $pendingActionsCount,
                'overdue_count' => $overdueCount,
                'fleet_issues_count' => $fleetIssuesCount,
                'maintenance_units_count' => $maintenanceUnitsCount,
                'out_of_stock_equipment_count' => $outOfStockEquipmentCount,
                'monthly_income' => $monthlyIncome,
                'monthly_net_cashflow' => $monthlyIncome - $monthlyExpense,
                'active_staff_count' => $activeStaffCount,
                'inactive_staff_count' => $inactiveStaffCount,
                'customers_count' => $customersCount,
            ],
            'alerts' => array_slice($alerts, 0, 6),
            'userBreakdown' => array_values($roleStats),
        ];
    }
}
