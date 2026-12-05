<?php

namespace App\Http\Requests\Category;

use App\Models\Category;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateCategoryRequest extends FormRequest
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
            && $actor->can('update', $category);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $name = $this->string('name')->trim()->value();
        $rawSlug = $this->string('slug')->trim()->value();
        $description = $this->string('description')->trim()->value();
        $icon = $this->string('icon')->trim()->lower()->value();

        $slugSource = $rawSlug !== '' ? $rawSlug : $name;

        $this->merge([
            'name' => $name,
            'slug' => Str::slug($slugSource, dictionary: ['&' => 'dan']),
            'description' => $description !== '' ? $description : null,
            'icon' => $icon !== '' ? $icon : null,
        ]);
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

        return [
            'name' => ['required', 'string', 'max:100', Rule::unique(Category::class)->ignore($category->id)],
            'slug' => ['required', 'string', 'max:120', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique(Category::class)->ignore($category->id)],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['nullable', 'string', 'max:50', 'regex:/^[a-z0-9-]+$/'],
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
            'name' => 'nama kategori',
            'slug' => 'slug',
            'description' => 'deskripsi',
            'icon' => 'ikon',
        ];
    }
}
