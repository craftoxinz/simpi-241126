<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\StoreSetting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

class StoreSettingsService
{
    public const CACHE_KEY = 'store_settings.all';

    /**
     * Get all store settings merged with config/model defaults.
     *
     * @return array{
     *     store_name: string,
     *     store_address: string,
     *     store_operating_hours: string,
     *     store_whatsapp: string,
     *     payment_bank_name: string,
     *     payment_account_number: string,
     *     payment_account_holder: string,
     *     payment_instructions: string,
     *     down_payment_percent: int,
     *     self_cancel_hours: int,
     * }
     */
    public function all(): array
    {
        $defaults = $this->defaults();

        if (! Schema::hasTable('store_settings')) {
            return $defaults;
        }

        /** @var array<string, string|null> $stored */
        $stored = Cache::rememberForever(
            self::CACHE_KEY,
            static fn (): array => StoreSetting::query()
                ->pluck('value', 'key')
                ->all(),
        );

        return [
            'store_name' => $this->stringValue($stored, 'store_name', $defaults['store_name']),
            'store_address' => $this->stringValue($stored, 'store_address', $defaults['store_address']),
            'store_operating_hours' => $this->stringValue($stored, 'store_operating_hours', $defaults['store_operating_hours']),
            'store_whatsapp' => $this->stringValue($stored, 'store_whatsapp', $defaults['store_whatsapp']),
            'payment_bank_name' => $this->stringValue($stored, 'payment_bank_name', $defaults['payment_bank_name']),
            'payment_account_number' => $this->stringValue($stored, 'payment_account_number', $defaults['payment_account_number']),
            'payment_account_holder' => $this->stringValue($stored, 'payment_account_holder', $defaults['payment_account_holder']),
            'payment_instructions' => $this->stringValue($stored, 'payment_instructions', $defaults['payment_instructions']),
            'down_payment_percent' => $this->intValue($stored, 'down_payment_percent', $defaults['down_payment_percent'], 10, 100),
            'self_cancel_hours' => $this->intValue($stored, 'self_cancel_hours', $defaults['self_cancel_hours'], 1, 72),
        ];
    }

    /**
     * Get the rental configuration shape expected by customer booking/invoice views.
     *
     * @return array{
     *     store: array{name: string, address: string, operating_hours: string, whatsapp: string},
     *     payment: array{bank_name: string, account_number: string, account_holder: string, instructions: string},
     *     down_payment_percent: int,
     *     self_cancel_hours: int,
     * }
     */
    public function rentalConfig(): array
    {
        $all = $this->all();

        return [
            'store' => [
                'name' => $all['store_name'],
                'address' => $all['store_address'],
                'operating_hours' => $all['store_operating_hours'],
                'whatsapp' => $all['store_whatsapp'],
            ],
            'payment' => [
                'bank_name' => $all['payment_bank_name'],
                'account_number' => $all['payment_account_number'],
                'account_holder' => $all['payment_account_holder'],
                'instructions' => $all['payment_instructions'],
            ],
            'down_payment_percent' => $all['down_payment_percent'],
            'self_cancel_hours' => $all['self_cancel_hours'],
        ];
    }

    /**
     * Get the down payment rate as a decimal (e.g. 0.50 for 50%).
     */
    public function downPaymentRate(): float
    {
        return round($this->all()['down_payment_percent'] / 100, 4);
    }

    /**
     * Get the self-cancellation window in hours.
     */
    public function selfCancelHours(): int
    {
        return $this->all()['self_cancel_hours'];
    }

    /**
     * Persist updated settings and clear cache.
     *
     * @param  array<string, int|string|null>  $values
     */
    public function update(array $values): void
    {
        $allowedKeys = array_keys($this->defaults());

        foreach ($allowedKeys as $key) {
            if (! array_key_exists($key, $values)) {
                continue;
            }

            $value = $values[$key];

            StoreSetting::query()->updateOrCreate(
                ['key' => $key],
                ['value' => $value !== null ? trim((string) $value) : null],
            );
        }

        Cache::forget(self::CACHE_KEY);
    }

    /**
     * @return array{
     *     store_name: string,
     *     store_address: string,
     *     store_operating_hours: string,
     *     store_whatsapp: string,
     *     payment_bank_name: string,
     *     payment_account_number: string,
     *     payment_account_holder: string,
     *     payment_instructions: string,
     *     down_payment_percent: int,
     *     self_cancel_hours: int,
     * }
     */
    private function defaults(): array
    {
        return [
            'store_name' => (string) config('rental.store.name', 'Buver Adventure'),
            'store_address' => (string) config('rental.store.address', 'Bandung — Kurdi, Antapani & Katapang'),
            'store_operating_hours' => (string) config('rental.store.operating_hours', 'Setiap hari, 08.00 – 21.00 WIB'),
            'store_whatsapp' => (string) config('rental.store.whatsapp', '+62 812-3456-7890'),
            'payment_bank_name' => (string) config('rental.payment.bank_name', 'Bank BCA'),
            'payment_account_number' => (string) config('rental.payment.account_number', '1234567890'),
            'payment_account_holder' => (string) config('rental.payment.account_holder', 'Buver Adventure'),
            'payment_instructions' => (string) config('rental.payment.instructions', 'Cantumkan nomor invoice pada berita transfer.'),
            'down_payment_percent' => (int) round(Booking::DOWN_PAYMENT_RATE * 100),
            'self_cancel_hours' => Booking::SELF_CANCEL_WINDOW_HOURS,
        ];
    }

    /**
     * @param  array<string, string|null>  $stored
     */
    private function stringValue(array $stored, string $key, string $default): string
    {
        $val = $stored[$key] ?? null;

        return is_string($val) && trim($val) !== '' ? trim($val) : $default;
    }

    /**
     * @param  array<string, string|null>  $stored
     */
    private function intValue(array $stored, string $key, int $default, int $min, int $max): int
    {
        $val = $stored[$key] ?? null;

        if ($val === null || ! is_numeric($val)) {
            return $default;
        }

        return max($min, min($max, (int) $val));
    }
}
