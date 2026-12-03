<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreGalleryItemRequest extends FormRequest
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
            'cluster_id' => ['nullable', 'integer', 'exists:clusters,id'],
            'title' => ['required', 'string', 'max:200'],
            'slug' => ['nullable', 'string', 'max:180', 'unique:gallery_items,slug'],
            'category' => ['required', 'in:exterior,interior,landscape,masterplan,journal'],
            'caption' => ['required', 'string', 'max:2000'],
            'story_body' => ['nullable', 'string', 'max:10000'],
            'image_path' => ['required', 'string', 'max:500'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
