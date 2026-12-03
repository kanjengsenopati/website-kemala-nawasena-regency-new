<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreFacilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('slug') && trim((string) $this->input('slug')) === '') {
            $this->merge(['slug' => null]);
        }
        if (! $this->filled('icon_name')) {
            $this->merge(['icon_name' => 'sparkles']);
        }
        if (! $this->filled('image_path')) {
            $this->merge(['image_path' => '/assets/production/ruang-publik.jpeg']);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:160', 'unique:facilities,slug'],
            'category' => ['required', 'in:clubhouse,landscape,security,wellness,infrastructure'],
            'summary' => ['required', 'string', 'max:1000'],
            'description' => ['required', 'string', 'max:4000'],
            'icon_name' => ['nullable', 'string', 'max:80'],
            'image_path' => ['nullable', 'string', 'max:500'],
            'highlight_metric' => ['required', 'string', 'max:100'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
