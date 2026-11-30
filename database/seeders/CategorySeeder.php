<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            [
                'name' => 'Tenda',
                'slug' => 'tenda',
                'description' => 'Berbagai ukuran tenda dome, ultralight, dan flysheet untuk berkemah.',
                'icon' => 'tent',
            ],
            [
                'name' => 'Carrier & Tas',
                'slug' => 'carrier-dan-tas',
                'description' => 'Tas carrier, daypack, dan dry bag untuk membawa perlengkapan pendakian.',
                'icon' => 'backpack',
            ],
            [
                'name' => 'Memasak',
                'slug' => 'memasak',
                'description' => 'Kompor portable, nesting, gas kaleng, dan peralatan masak outdoor.',
                'icon' => 'flame',
            ],
            [
                'name' => 'Pendakian',
                'slug' => 'pendakian',
                'description' => 'Trekking pole, gaiter, dan perlengkapan penunjang jalur pendakian.',
                'icon' => 'mountain',
            ],
            [
                'name' => 'Tidur & Matras',
                'slug' => 'tidur-dan-matras',
                'description' => 'Sleeping bag, matras spon, matras angin, dan hammock.',
                'icon' => 'bed',
            ],
            [
                'name' => 'Penerangan',
                'slug' => 'penerangan',
                'description' => 'Headlamp, lentera tenda, dan senter outdoor.',
                'icon' => 'flashlight',
            ],
        ];

        foreach ($categories as $category) {
            Category::query()->updateOrCreate(
                ['slug' => $category['slug']],
                [
                    'name' => $category['name'],
                    'description' => $category['description'],
                    'icon' => $category['icon'],
                ],
            );
        }
    }
}
