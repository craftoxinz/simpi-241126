<?php

namespace App\Http\Requests\Staff;

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\FinancialRecord;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFinancialRecordRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $record = $this->route('financialRecord');

        if (! $record instanceof FinancialRecord) {
            return false;
        }

        if ($record->is_automatic) {
            return false;
        }

        return $this->user()?->can('update', $record) ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $type = FinancialRecordType::tryFrom((string) $this->input('type'));
        $allowedCategories = $type !== null
            ? array_map(static fn (FinancialRecordCategory $c): string => $c->value, FinancialRecordCategory::forType($type))
            : [];

        return [
            'type' => ['required', Rule::enum(FinancialRecordType::class)],
            'category' => ['required', 'string', Rule::in($allowedCategories)],
            'amount' => ['required', 'numeric', 'min:1', 'max:9999999999'],
            'transaction_date' => ['required', 'date'],
            'description' => ['required', 'string', 'max:500'],
            'equipment_unit_id' => ['nullable', 'integer', 'exists:equipment_units,id'],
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
            'type.required' => 'Tipe transaksi wajib dipilih.',
            'category.required' => 'Kategori transaksi wajib dipilih.',
            'category.in' => 'Kategori tidak sesuai dengan tipe transaksi yang dipilih.',
            'amount.required' => 'Nominal transaksi wajib diisi.',
            'amount.numeric' => 'Nominal transaksi harus berupa angka.',
            'amount.min' => 'Nominal transaksi minimal Rp 1.',
            'transaction_date.required' => 'Tanggal transaksi wajib diisi.',
            'transaction_date.date' => 'Format tanggal transaksi tidak valid.',
            'description.required' => 'Keterangan transaksi wajib diisi.',
            'description.max' => 'Keterangan transaksi maksimal 500 karakter.',
            'equipment_unit_id.exists' => 'Unit fisik yang dipilih tidak ditemukan.',
        ];
    }
}
