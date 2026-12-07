<?php

namespace App\Http\Requests\Equipment;

use App\Models\Category;
use App\Models\Equipment;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateEquipmentRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $actor = $this->user();
        $equipment = $this->route('equipment');

        return $actor instanceof User
            && $equipment instanceof Equipment
            && $actor->can('update', $equipment);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $name = $this->string('name')->trim()->value();
        $rawSlug = $this->string('slug')->trim()->value();
        $description = $this->string('description')->trim()->value();
        $specifications = $this->string('specifications')->trim()->value();
        $capacity = $this->string('capacity')->trim()->value();

        $slugSource = $rawSlug !== '' ? $rawSlug : $name;

        $equipment = $this->route('equipment');
        $defaultIsActive = $equipment instanceof Equipment ? $equipment->is_active : true;

        $this->merge([
            'name' => $name,
            'slug' => Str::slug($slugSource, dictionary: ['&' => 'dan']),
            'description' => $description !== '' ? $description : null,
            'specifications' => $specifications !== '' ? $specifications : null,
            'capacity' => $capacity !== '' ? $capacity : null,
            'is_active' => $this->has('is_active') ? $this->boolean('is_active') : $defaultIsActive,
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Equipment $equipment */
        $equipment = $this->route('equipment');

        return [
            'category_id' => ['required', 'integer', Rule::exists(Category::class, 'id')],
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['required', 'string', 'max:170', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique(Equipment::class)->ignore($equipment->id)],
            'description' => ['nullable', 'string', 'max:2000'],
            'specifications' => ['nullable', 'string', 'max:2000'],
            'capacity' => ['nullable', 'string', 'max:50'],
            'price_per_day' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    /**
     * Get custom attributes for validator errors.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'category_id' => 'kategori',
            'name' => 'nama alat',
            'slug' => 'slug',
            'description' => 'deskripsi',
            'specifications' => 'spesifikasi',
            'capacity' => 'kapasitas',
            'price_per_day' => 'harga sewa per hari',
            'is_active' => 'status katalog',
        ];
    }
}
