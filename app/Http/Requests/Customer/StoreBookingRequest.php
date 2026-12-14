<?php

namespace App\Http\Requests\Customer;

use App\Enums\UserRole;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreBookingRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to create a customer booking.
     */
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::Customer;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'start_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'end_date' => ['required', 'date_format:Y-m-d', 'after:start_date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.equipment_id' => ['required', 'integer', 'distinct', 'exists:equipment,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'notes' => ['nullable', 'string', 'max:1000'],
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
            'start_date.required' => 'Tanggal mulai sewa wajib diisi.',
            'start_date.date_format' => 'Format tanggal mulai sewa tidak valid.',
            'start_date.after_or_equal' => 'Tanggal mulai sewa minimal hari ini.',
            'end_date.required' => 'Tanggal selesai sewa wajib diisi.',
            'end_date.date_format' => 'Format tanggal selesai sewa tidak valid.',
            'end_date.after' => 'Tanggal selesai sewa harus setelah tanggal mulai (minimal 1 hari sewa).',
            'items.required' => 'Pilih minimal satu alat untuk disewa.',
            'items.min' => 'Pilih minimal satu alat untuk disewa.',
            'items.*.equipment_id.distinct' => 'Alat yang sama tidak boleh duplikat dalam satu pesanan.',
            'items.*.equipment_id.exists' => 'Salah satu alat yang dipilih sudah tidak tersedia di katalog.',
            'items.*.quantity.min' => 'Jumlah setiap alat minimal 1 unit.',
            'notes.max' => 'Catatan tambahan maksimal 1.000 karakter.',
        ];
    }

    /**
     * Extract validated items as an equipment_id => quantity map.
     *
     * @return array<int, int>
     */
    public function requestedQuantities(): array
    {
        /** @var list<array{equipment_id: int|string, quantity: int|string}> $items */
        $items = $this->validated('items');
        $map = [];

        foreach ($items as $item) {
            $map[(int) $item['equipment_id']] = (int) $item['quantity'];
        }

        return $map;
    }
}
