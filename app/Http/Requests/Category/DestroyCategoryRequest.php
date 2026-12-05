<?php

namespace App\Http\Requests\Category;

use App\Models\Category;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DestroyCategoryRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $actor = $this->user();
        $category = $this->route('category');

        return $actor instanceof User
            && $category instanceof Category
            && $actor->can('delete', $category);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        if ($this->input('replacement_category_id') === '') {
            $this->merge([
                'replacement_category_id' => null,
            ]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Category $category */
        $category = $this->route('category');
        $hasReferencedEquipment = $category->equipment()->withTrashed()->exists();

        return [
            'replacement_category_id' => [
                $hasReferencedEquipment ? 'required' : 'nullable',
                'integer',
                Rule::notIn([$category->id]),
                Rule::exists(Category::class, 'id'),
            ],
        ];
    }

    /**
     * Get custom validation messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'replacement_category_id.required' => 'Pilih kategori pengganti sebelum menghapus kategori yang masih digunakan.',
            'replacement_category_id.not_in' => 'Kategori pengganti harus berbeda dari kategori yang akan dihapus.',
            'replacement_category_id.exists' => 'Kategori pengganti yang dipilih tidak ditemukan.',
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
            'replacement_category_id' => 'kategori pengganti',
        ];
    }
}
