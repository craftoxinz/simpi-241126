<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\User;
use App\Notifications\AppActivityNotification;
use Illuminate\Support\Facades\Notification;

class AppNotificationService
{
    public function notifyCustomerBookingAccepted(Booking $booking): void
    {
        $booking->loadMissing('user');

        $booking->user->notify(new AppActivityNotification(
            activityType: 'booking_accepted',
            title: 'Pesanan Diterima',
            message: "DP untuk pesanan {$booking->invoice_no} telah diverifikasi. Alat siap diambil sesuai jadwal.",
            href: route('customer.bookings.show', $booking->invoice_no),
            tone: 'success',
            invoiceNo: $booking->invoice_no,
        ));
    }

    public function notifyCustomerBookingRejected(Booking $booking, ?string $reason = null): void
    {
        $booking->loadMissing('user');

        $detail = $reason ? " Alasan: {$reason}" : '';

        $booking->user->notify(new AppActivityNotification(
            activityType: 'booking_rejected',
            title: 'Pesanan Ditolak',
            message: "Pesanan {$booking->invoice_no} ditolak.{$detail}",
            href: route('customer.bookings.show', $booking->invoice_no),
            tone: 'destructive',
            invoiceNo: $booking->invoice_no,
        ));
    }

    public function notifyCustomerCancellationDecided(Booking $booking, bool $approved): void
    {
        $booking->loadMissing('user');

        $booking->user->notify(new AppActivityNotification(
            activityType: $approved ? 'cancellation_approved' : 'cancellation_rejected',
            title: $approved ? 'Pembatalan Disetujui' : 'Pembatalan Ditolak',
            message: $approved
                ? "Pengajuan pembatalan untuk {$booking->invoice_no} telah disetujui."
                : "Pengajuan pembatalan untuk {$booking->invoice_no} ditolak. Pesanan tetap aktif.",
            href: route('customer.bookings.show', $booking->invoice_no),
            tone: $approved ? 'info' : 'warning',
            invoiceNo: $booking->invoice_no,
        ));
    }

    public function notifyCustomerBookingSettled(Booking $booking): void
    {
        $booking->loadMissing('user');

        $booking->user->notify(new AppActivityNotification(
            activityType: 'booking_settled',
            title: 'Sewa Selesai & Lunas',
            message: "Terima kasih! Pesanan {$booking->invoice_no} telah lunas. Anda dapat memberikan ulasan alat.",
            href: route('customer.bookings.show', $booking->invoice_no),
            tone: 'success',
            invoiceNo: $booking->invoice_no,
        ));
    }

    public function notifyStaffDownPaymentUploaded(Booking $booking): void
    {
        $booking->loadMissing('user');

        $staff = User::query()
            ->where('is_active', true)
            ->whereIn('role', [
                UserRole::Admin->value,
                UserRole::OwnerManager->value,
                UserRole::Cashier->value,
            ])
            ->get();

        if ($staff->isEmpty()) {
            return;
        }

        Notification::send($staff, new AppActivityNotification(
            activityType: 'dp_uploaded',
            title: 'Bukti DP Baru Diunggah',
            message: "{$booking->user->name} mengunggah bukti DP untuk {$booking->invoice_no}.",
            href: route('staff.bookings.show', $booking->invoice_no),
            tone: 'info',
            invoiceNo: $booking->invoice_no,
        ));
    }

    public function notifyStaffCancellationRequested(Booking $booking): void
    {
        $booking->loadMissing('user');

        $staff = User::query()
            ->where('is_active', true)
            ->whereIn('role', [
                UserRole::Admin->value,
                UserRole::OwnerManager->value,
                UserRole::Cashier->value,
            ])
            ->get();

        if ($staff->isEmpty()) {
            return;
        }

        Notification::send($staff, new AppActivityNotification(
            activityType: 'cancellation_requested',
            title: 'Pengajuan Pembatalan Baru',
            message: "{$booking->user->name} mengajukan pembatalan untuk {$booking->invoice_no}.",
            href: route('staff.bookings.show', $booking->invoice_no),
            tone: 'warning',
            invoiceNo: $booking->invoice_no,
        ));
    }
}
