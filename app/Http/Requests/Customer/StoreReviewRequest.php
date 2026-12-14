<?php

namespace App\Http\Requests\Customer;

use App\Models\BookingItem;
use App\Models\Review;
use Illuminate\Foundation\Http\FormRequest;

class StoreReviewRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to submit a review for this booking item.
     */
    public function authorize(): bool
    {
        $bookingItem = $this->route('bookingItem');

        return $bookingItem instanceof BookingItem
            && $this->user()?->can('create', [Review::class, $bookingItem]) === true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * Get custom Indonesian validation messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'rating.required' => 'Pilih rating 1 sampai 5 bintang.',
            'rating.integer' => 'Rating harus berupa angka bulat.',
            'rating.min' => 'Rating minimal 1 bintang.',
            'rating.max' => 'Rating maksimal 5 bintang.',
            'comment.max' => 'Komentar ulasan maksimal 500 karakter.',
        ];
    }
}
