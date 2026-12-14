<?php

namespace Database\Factories;

use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\Review;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Review>
 */
class ReviewFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'booking_item_id' => BookingItem::factory(),
            'equipment_id' => Equipment::factory(),
            'user_id' => User::factory(),
            'rating' => 5,
            'comment' => 'Alat bersih, wangi, dan nyaman digunakan saat pendakian.',
            'is_hidden' => false,
        ];
    }

    /**
     * Mark the review as hidden by moderation.
     */
    public function hidden(): static
    {
        return $this->state(fn (array $attributes): array => [
            'is_hidden' => true,
        ]);
    }

    /**
     * Set a specific star rating (1–5).
     */
    public function rating(int $rating): static
    {
        return $this->state(fn (array $attributes): array => [
            'rating' => $rating,
        ]);
    }
}
