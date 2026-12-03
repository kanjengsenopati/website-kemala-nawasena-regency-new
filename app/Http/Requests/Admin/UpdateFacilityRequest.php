<?php

namespace App\Http\Requests\Admin;

use App\Models\Facility;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFacilityRequest extends FormRequest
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
        $facility = $this->route('facility');
        $facilityId = $facility instanceof Facility ? $facility->id : $facility;

        return [
            'name' => ['sometimes', 'required', 'string', 'max:160'],
            'slug' => ['nullable', 'string', 'max:160', Rule::unique('facilities', 'slug')->ignore($facilityId)],
            'category' => ['sometimes', 'required', 'in:clubhouse,landscape,security,wellness,infrastructure'],
            'summary' => ['sometimes', 'required', 'string', 'max:1000'],
            'description' => ['sometimes', 'required', 'string', 'max:4000'],
            'icon_name' => ['sometimes', 'nullable', 'string', 'max:80'],
            'image_path' => ['sometimes', 'nullable', 'string', 'max:500'],
            'highlight_metric' => ['sometimes', 'required', 'string', 'max:100'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
