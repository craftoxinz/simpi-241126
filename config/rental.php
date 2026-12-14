<?php

return [
    'store' => [
        'name' => env('RENTAL_STORE_NAME', 'Buver Adventure'),
        'address' => env('RENTAL_STORE_ADDRESS', 'Bandung — Kurdi, Antapani & Katapang'),
        'operating_hours' => env('RENTAL_OPERATING_HOURS', 'Setiap hari, 08.00 – 21.00 WIB'),
        'whatsapp' => env('RENTAL_WHATSAPP', '+62 812-3456-7890'),
    ],

    'payment' => [
        'bank_name' => env('RENTAL_BANK_NAME', 'Bank BCA'),
        'account_number' => env('RENTAL_BANK_ACCOUNT_NUMBER', '1234567890'),
        'account_holder' => env('RENTAL_BANK_ACCOUNT_HOLDER', 'Buver Adventure'),
        'instructions' => env(
            'RENTAL_PAYMENT_INSTRUCTIONS',
            'Cantumkan nomor invoice pada berita transfer.',
        ),
    ],
];
