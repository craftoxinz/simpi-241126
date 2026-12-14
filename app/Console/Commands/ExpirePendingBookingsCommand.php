<?php

namespace App\Console\Commands;

use App\Services\BookingService;
use Illuminate\Console\Command;

class ExpirePendingBookingsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'bookings:expire';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Tandai pesanan berstatus pending yang telah melewati batas waktu expires_at sebagai kedaluwarsa.';

    /**
     * Execute the console command.
     */
    public function handle(BookingService $bookingService): int
    {
        $expiredCount = $bookingService->expireOverduePendingBookings();

        $this->info("Berhasil menandai {$expiredCount} pesanan kedaluwarsa.");

        return self::SUCCESS;
    }
}
