<?php

namespace App\Console\Commands;

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Notifications\AppActivityNotification;
use Illuminate\Console\Command;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Date;

class SendReturnRemindersCommand extends Command
{
    protected $signature = 'bookings:send-return-reminders';

    protected $description = 'Send in-app return reminders (H-1 and overdue) to customers with active bookings.';

    public function handle(): int
    {
        $today = Date::today();
        $tomorrow = $today->copy()->addDay()->toDateString();
        $todayStr = $today->toDateString();

        $sentCount = 0;

        $dueTomorrow = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', $tomorrow)
            ->with('user')
            ->get();

        foreach ($dueTomorrow as $booking) {
            if ($this->alreadyNotifiedToday($booking->user_id, 'return_reminder', $booking->invoice_no, $todayStr)) {
                continue;
            }

            $booking->user->notify(new AppActivityNotification(
                activityType: 'return_reminder',
                title: 'Pengingat Pengembalian Besok',
                message: "Pesanan {$booking->invoice_no} dijadwalkan kembali besok ({$booking->end_date->format('d/m/Y')}).",
                href: route('customer.bookings.show', $booking->invoice_no),
                tone: 'warning',
                invoiceNo: $booking->invoice_no,
            ));

            $sentCount++;
        }

        $overdue = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', '<', $todayStr)
            ->with('user')
            ->get();

        foreach ($overdue as $booking) {
            if ($this->alreadyNotifiedToday($booking->user_id, 'return_overdue', $booking->invoice_no, $todayStr)) {
                continue;
            }

            $booking->user->notify(new AppActivityNotification(
                activityType: 'return_overdue',
                title: 'Sewa Melewati Batas Pengembalian',
                message: "Pesanan {$booking->invoice_no} melewati tanggal kembali ({$booking->end_date->format('d/m/Y')}). Segera kembalikan alat ke toko.",
                href: route('customer.bookings.show', $booking->invoice_no),
                tone: 'destructive',
                invoiceNo: $booking->invoice_no,
            ));

            $sentCount++;
        }

        $this->info("Sent {$sentCount} return reminder notification(s).");

        return self::SUCCESS;
    }

    private function alreadyNotifiedToday(int $userId, string $activityType, string $invoiceNo, string $todayStr): bool
    {
        return DatabaseNotification::query()
            ->where('notifiable_id', $userId)
            ->whereDate('created_at', $todayStr)
            ->where('data->type', $activityType)
            ->where('data->invoice_no', $invoiceNo)
            ->exists();
    }
}
