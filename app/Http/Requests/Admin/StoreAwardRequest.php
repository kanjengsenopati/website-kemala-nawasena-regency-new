<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreAwardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'issuer' => ['required', 'string', 'max:200'],
            'year' => ['required', 'string', 'max:20'],
            'category' => ['required', 'string', 'max:160'],
            'description' => ['required', 'string', 'max:3000'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'is_published' => ['sometimes', 'boolean'],
        ];
    }
}
