<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $accounts = [
            [
                'name' => 'Admin',
                'email' => 'admin@example.test',
                'phone_number' => '081234567899',
                'role' => UserRole::Admin,
            ],
            [
                'name' => 'Petugas Gudang',
                'email' => 'gudang@example.test',
                'phone_number' => '081234567891',
                'role' => UserRole::WarehouseStaff,
            ],
            [
                'name' => 'Kasir',
                'email' => 'kasir@example.test',
                'phone_number' => '081234567892',
                'role' => UserRole::Cashier,
            ],
            [
                'name' => 'Pemilik',
                'email' => 'owner@example.test',
                'phone_number' => '081234567890',
                'role' => UserRole::OwnerManager,
            ],
            [
                'name' => 'Penyewa',
                'email' => 'penyewa@example.test',
                'phone_number' => '081234567893',
                'role' => UserRole::Customer,
            ],
        ];

        foreach ($accounts as $account) {
            $user = User::firstOrNew(['email' => $account['email']]);

            $user->forceFill([
                'name' => $account['name'],
                'phone_number' => $account['phone_number'],
                'password' => 'password',
                'role' => $account['role'],
                'is_active' => true,
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();
        }
    }
}
