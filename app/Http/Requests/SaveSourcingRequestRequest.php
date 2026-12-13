<?php

namespace App\Http\Requests;

use App\Support\RequestRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;

/**
 * Posting or changing a product request. Photos are required when posting and are checked again
 * on the server by the request service; this class is the first gate, not the only one.
 */
class SaveSourcingRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $creating = $this->route('sourcingRequest') === null;
        $kilobytes = RequestRules::maxImageMb() * 1024;

        return [
            'title' => ['required', 'string', 'min:3', 'max:255'],
            'category' => ['required', 'string', 'max:100'],
            'subcategory' => ['required', 'string', 'max:100'],
            'description' => ['required', 'string', 'min:10', 'max:3000'],
            'quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            // A budget is a guide and optional. When one is given it needs both ends, and the top may not be below the bottom.
            'budget_min' => ['nullable', 'required_with:budget_max', 'numeric', 'min:0', 'max:999999999'],
            'budget_max' => $this->filled('budget_min')
                ? ['required', 'numeric', 'gte:budget_min', 'max:999999999']
                : ['nullable', 'required_with:budget_min', 'numeric', 'min:0', 'max:999999999'],
            'photos' => [$creating ? 'required' : 'nullable', 'array', 'max:'.RequestRules::maxPhotos()],
            'photos.*' => ['file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.$kilobytes],
            'remove_images' => ['nullable', 'array'],
            'remove_images.*' => ['integer'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        $mb = RequestRules::maxImageMb();

        return [
            'title.required' => 'Say what you need.',
            'description.required' => 'Describe the product so traders know what to offer.',
            'description.min' => 'Describe the product in a few more words.',
            'subcategory.required' => 'Choose the type of product.',
            'photos.required' => 'Add at least one photo of the product you need.',
            'photos.max' => 'You can add up to '.RequestRules::maxPhotos().' photos.',
            'photos.*.image' => 'Each photo must be an image.',
            'photos.*.mimes' => 'Photos must be JPG, PNG or WebP.',
            'photos.*.max' => "Each photo can be up to {$mb} MB.",
            'photos.*.uploaded' => "A photo could not be uploaded. Each photo can be up to {$mb} MB.",
        ];
    }

    /** @return array{title: string, category: string, subcategory: string, description: string, quantity: int|string, budget_min: int|float|string, budget_max: int|float|string} */
    public function requestData(): array
    {
        return [
            'title' => $this->string('title')->toString(),
            'category' => $this->string('category')->toString(),
            'subcategory' => $this->string('subcategory')->toString(),
            'description' => $this->string('description')->toString(),
            'quantity' => $this->integer('quantity'),
            'budget_min' => $this->float('budget_min'),
            'budget_max' => $this->float('budget_max'),
        ];
    }

    /** @return list<UploadedFile> */
    public function photoFiles(): array
    {
        return array_values(array_filter((array) $this->file('photos')));
    }

    /** @return list<int> */
    public function removedImageIds(): array
    {
        return array_values(array_map('intval', (array) $this->input('remove_images', [])));
    }
}
