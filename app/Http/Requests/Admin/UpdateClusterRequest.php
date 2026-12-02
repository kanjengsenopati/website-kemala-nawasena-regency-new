<?php

namespace App\Http\Requests\Admin;

use App\Models\Cluster;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateClusterRequest extends FormRequest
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
        $cluster = $this->route('cluster');
        $clusterId = $cluster instanceof Cluster ? $cluster->id : $cluster;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:160', Rule::unique('clusters', 'slug')->ignore($clusterId)],
            'tagline' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'required', 'string', 'max:5000'],
            'architectural_style' => ['sometimes', 'required', 'string', 'max:160'],
            'location_zone' => ['sometimes', 'required', 'string', 'max:160'],
            'starting_price' => ['sometimes', 'required', 'integer', 'min:0'],
            'total_units' => ['sometimes', 'required', 'integer', 'min:0'],
            'available_units' => ['sometimes', 'required', 'integer', 'min:0'],
            'status' => ['sometimes', 'required', 'in:available,limited,sold_out,coming_soon'],
            'cover_image' => ['sometimes', 'required', 'string', 'max:255'],
            'siteplan_zone_code' => ['sometimes', 'required', 'string', 'max:50'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
