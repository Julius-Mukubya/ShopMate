<?php

namespace App\Http\Requests;

use App\Support\RequestRules;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;

/**
 * An offer, in either of its two forms. The rules here are about the shape of the input; what a trader
 * may offer (their own products, their stock, their supplier) is decided by RequestOfferService.
 */
class SaveRequestOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $kb = RequestRules::maxImageMb() * 1024;
        $sourced = $this->input('kind') === 'sourced';
        $existing = $this->input('kind') === 'existing';

        return [
            'kind' => ['required', 'in:existing,sourced'],
            'unit_price' => [$existing && $this->user()?->canBroker() ? 'nullable' : 'required', 'numeric', 'min:0.01', 'max:999999999'],
            'delivery_estimate' => ['required', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1500'],

            // A product cannot be swapped on an offer already sent; withdraw it and send a new one.
            'product_id' => [$existing && $this->route('offer') === null ? 'required' : 'nullable', 'integer'],
            'product_variant_id' => ['nullable', 'integer'],

            'name' => [$sourced ? 'required' : 'nullable', 'string', 'min:3', 'max:255'],
            'description' => [$sourced ? 'required' : 'nullable', 'string', 'min:10', 'max:3000'],
            'specifications' => ['nullable', 'array', 'max:12'],
            'specifications.*.label' => ['nullable', 'string', 'max:60'],
            'specifications.*.value' => ['nullable', 'string', 'max:200'],
            'sourcing_days' => [$sourced ? 'required' : 'nullable', 'integer', 'min:1', 'max:120'],
            'publication' => ['nullable', 'in:private,public'],
            'supplier_id' => ['nullable', 'integer'],

            'photos' => ['nullable', 'array', 'max:'.RequestRules::maxPhotos()],
            'photos.*' => ['file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.$kb],
            'remove_images' => ['nullable', 'array'],
            'remove_images.*' => ['integer'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'unit_price.required' => 'Enter the price for each item.',
            'delivery_estimate.required' => 'Say how long delivery will take.',
            'product_id.required' => 'Choose the product you are offering.',
            'name.required' => 'Name the product you will source.',
            'description.required' => 'Describe the product you will source (at least 10 characters).',
            'sourcing_days.required' => 'Say how many days it will take to source.',
            'photos.*.image' => 'Each photo must be a JPG, PNG or WebP image.',
            'photos.*.mimes' => 'Each photo must be a JPG, PNG or WebP image.',
            'photos.*.max' => 'Each photo can be up to '.RequestRules::maxImageMb().' MB.',
        ];
    }

    /** @return array<string, mixed> */
    public function offerData(): array
    {
        $notes = $this->string('notes')->trim()->toString();

        return [
            'kind' => $this->string('kind')->toString(),
            'unit_price' => $this->input('unit_price') === null || $this->input('unit_price') === '' ? null : $this->float('unit_price'),
            'delivery_estimate' => $this->string('delivery_estimate')->toString(),
            'notes' => $notes === '' ? null : $notes,
            'product_id' => $this->integer('product_id'),
            'product_variant_id' => $this->integer('product_variant_id'),
            'name' => $this->string('name')->toString(),
            'description' => $this->string('description')->toString(),
            'specifications' => (array) $this->input('specifications', []),
            'sourcing_days' => $this->integer('sourcing_days'),
            'publication' => $this->string('publication', 'private')->toString(),
            'supplier_id' => $this->integer('supplier_id'),
        ];
    }

    /** @return list<UploadedFile> */
    public function photoFiles(): array
    {
        return array_values(array_filter((array) $this->file('photos'), fn ($file): bool => $file instanceof UploadedFile));
    }

    /** @return list<int> */
    public function removedImageIds(): array
    {
        return array_values(array_map('intval', (array) $this->input('remove_images', [])));
    }
}
