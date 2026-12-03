<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreClusterRequest extends FormRequest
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
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:160', 'unique:clusters,slug'],
            'tagline' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'architectural_style' => ['required', 'string', 'max:160'],
            'location_zone' => ['required', 'string', 'max:160'],
            'starting_price' => ['required', 'integer', 'min:0'],
            'total_units' => ['required', 'integer', 'min:0'],
            'available_units' => ['required', 'integer', 'min:0'],
            'status' => ['required', 'in:available,limited,sold_out,coming_soon'],
            'cover_image' => ['required', 'string', 'max:500'],
            'siteplan_zone_code' => ['required', 'string', 'max:50'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
