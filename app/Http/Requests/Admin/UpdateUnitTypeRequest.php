<?php

namespace App\Http\Requests\Admin;

use App\Models\UnitType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUnitTypeRequest extends FormRequest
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
        $unitType = $this->route('unitType');
        $unitTypeId = $unitType instanceof UnitType ? $unitType->id : $unitType;

        return [
            'cluster_id' => ['sometimes', 'required', 'integer', 'exists:clusters,id'],
            'name' => ['sometimes', 'required', 'string', 'max:160'],
            'type_label' => ['nullable', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:160', Rule::unique('unit_types', 'slug')->ignore($unitTypeId)],
            'price' => ['sometimes', 'required', 'integer', 'min:0'],
            'land_area_sqm' => ['sometimes', 'required', 'integer', 'min:1'],
            'building_area_sqm' => ['sometimes', 'required', 'integer', 'min:1'],
            'floors' => ['sometimes', 'required', 'integer', 'min:1', 'max:20'],
            'bedrooms' => ['sometimes', 'required', 'integer', 'min:0', 'max:20'],
            'bathrooms' => ['sometimes', 'required', 'integer', 'min:0', 'max:20'],
            'carports' => ['sometimes', 'required', 'integer', 'min:0', 'max:20'],
            'electricity_va' => ['nullable', 'integer', 'min:450'],
            'water_source' => ['nullable', 'string', 'max:160'],
            'orientation' => ['nullable', 'string', 'max:160'],
            'specifications_summary' => ['nullable', 'string', 'max:5000'],
            'finishing_materials' => ['nullable', 'array'],
            'finishing_materials.*' => ['string', 'max:300'],
            'floorplan_image' => ['nullable', 'string', 'max:500'],
            'cover_image' => ['nullable', 'string', 'max:500'],
            'gallery_images' => ['nullable', 'array'],
            'gallery_images.*' => ['string', 'max:500'],
            'tour_rooms' => ['nullable', 'array'],
            'tour_rooms.*.id' => ['required_with:tour_rooms', 'string', 'max:80'],
            'tour_rooms.*.name' => ['required_with:tour_rooms', 'string', 'max:160'],
            'tour_rooms.*.description' => ['nullable', 'string', 'max:300'],
            'tour_rooms.*.initial_yaw' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'tour_rooms.*.panorama_image' => ['required_with:tour_rooms', 'string', 'max:500'],
            'tour_rooms.*.hotspots' => ['nullable', 'array'],
            'tour_rooms.*.hotspots.*.id' => ['nullable', 'string', 'max:80'],
            'tour_rooms.*.hotspots.*.label' => ['required_with:tour_rooms.*.hotspots', 'string', 'max:160'],
            'tour_rooms.*.hotspots.*.target_room_id' => ['required_with:tour_rooms.*.hotspots', 'string', 'max:80'],
            'tour_rooms.*.hotspots.*.yaw' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'tour_rooms.*.hotspots.*.pitch' => ['nullable', 'numeric', 'min:-90', 'max:90'],
            'status' => ['sometimes', 'required', 'in:available,limited,sold_out'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
