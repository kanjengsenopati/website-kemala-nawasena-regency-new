<?php

namespace App\Http\Requests\Admin;

use App\Models\GalleryItem;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateGalleryItemRequest extends FormRequest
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
        $galleryItem = $this->route('galleryItem');
        $galleryItemId = $galleryItem instanceof GalleryItem ? $galleryItem->id : $galleryItem;

        return [
            'cluster_id' => ['nullable', 'integer', 'exists:clusters,id'],
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'slug' => ['nullable', 'string', 'max:180', Rule::unique('gallery_items', 'slug')->ignore($galleryItemId)],
            'category' => ['sometimes', 'required', 'in:exterior,interior,landscape,masterplan,journal'],
            'caption' => ['sometimes', 'required', 'string', 'max:2000'],
            'story_body' => ['nullable', 'string', 'max:10000'],
            'image_path' => ['sometimes', 'required', 'string', 'max:500'],
            'is_featured' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
