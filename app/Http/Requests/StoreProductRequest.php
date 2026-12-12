<?php

namespace App\Http\Requests;

use App\Enums\BrokerEarningModel;
use App\Models\Product;
use App\Services\BrokerListingService;
use App\Services\BrokerPricingService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;

/**
 * Used to create a product and to edit one.
 */
class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        $product = $this->route('product');

        return $this->user()?->canSell() === true
            && (! $product instanceof Product || $product->seller_id === $this->user()->id);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $product = $this->route('product');
        $isNew = ! $product instanceof Product;
        $maxImages = (int) config('catalog.images.max_per_product', 6);
        $category = (string) $this->input('category');

        return [
            ...$this->detailRules(),
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', Rule::in(array_keys(config('catalog.categories')))],
            'subcategory' => ['nullable', Rule::in(config("catalog.categories.{$category}.subcategories", []))],
            'description' => ['required', 'string', 'max:5000'],
            'price' => ['required', 'numeric', 'min:1', 'max:9999999999'],
            // The price before a discount; shown struck through.
            'compare_at_price' => ['nullable', 'numeric', 'gt:price', 'max:9999999999'],
            // New products need a count. Older untracked ones may stay blank.
            'stock_quantity' => [
                Rule::requiredIf(fn (): bool => ! $this->filled('variants')
                    && ($isNew || $product->stock_quantity !== null || $product->variants()->exists())),
                'nullable', 'integer', 'min:0', 'max:1000000',
            ],
            'min_order_quantity' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'is_resellable' => ['nullable', 'boolean'],
            // How brokers earn from this product, and how many may sell it.
            'broker_earning_model' => ['nullable', Rule::in(['markup', 'commission'])],
            'broker_earning_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'max_brokers' => ['nullable', 'integer', 'min:1', 'max:'.app(BrokerListingService::class)->platformMaximum()],
            'broker_requires_approval' => ['nullable', 'boolean'],
            'short_description' => ['nullable', 'string', 'max:160'],
            // Your own code; one product code is used once per shop.
            'sku' => [
                'nullable', 'string', 'max:60',
                Rule::unique('products', 'sku')
                    ->where('seller_id', $this->user()?->id)
                    ->ignore($product instanceof Product ? $product->id : null),
            ],
            'weight_kg' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'length_cm' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'width_cm' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'height_cm' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'package_weight_kg' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'package_length_cm' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'package_width_cm' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'package_height_cm' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'delivery_note' => ['nullable', 'string', 'max:500'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            // The count the form was opened with, so a sale made meanwhile is kept.
            'stock_loaded' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'variants' => ['nullable', 'array', 'max:50'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.size' => ['nullable', 'string', 'max:50'],
            'variants.*.color' => ['nullable', 'string', 'max:50'],
            'variants.*.price' => ['nullable', 'numeric', 'min:1', 'max:9999999999'],
            'variants.*.stock_quantity' => ['required', 'integer', 'min:0', 'max:1000000'],
            'variants.*.stock_loaded' => ['nullable', 'integer', 'min:0', 'max:1000000'],
            'images' => ['nullable', 'array', "max:{$maxImages}"],
            'images.*' => [
                'file', 'image', 'mimes:jpg,jpeg,png,webp',
                'max:'.(int) config('catalog.images.max_kilobytes', 5120),
            ],
            // The order the supplier arranged all photos in: a photo's id, or "new:N" for the Nth upload.
            'image_order' => ['nullable', 'array', "max:{$maxImages}"],
            'image_order.*' => ['string', 'regex:/^(\d+|new:\d+)$/'],
            'image_cover' => ['nullable', 'string', 'regex:/^(\d+|new:\d+)$/'],
            'add_another' => ['nullable', 'boolean'],
            'remove_image_ids' => ['nullable', 'array'],
            'remove_image_ids.*' => ['integer'],
            'primary_image_id' => ['nullable', 'integer'],
        ];
    }

    /**
     * Rules for each detail in config/catalog.php: fixed options must be one
     * of their keys; brand is short free text.
     *
     * @return array<string, mixed>
     */
    private function detailRules(): array
    {
        $rules = ['details' => ['nullable', 'array']];

        foreach (config('catalog.details') as $name => $detail) {
            if (! is_array($detail['options'])) {
                $rules["details.{$name}"] = ['nullable', 'string', 'max:60'];
            } elseif ($detail['multiple']) {
                $rules["details.{$name}"] = ['nullable', 'array', 'max:'.count($detail['options'])];
                $rules["details.{$name}.*"] = ['string', Rule::in(array_keys($detail['options']))];
            } else {
                $rules["details.{$name}"] = ['nullable', 'string', Rule::in(array_keys($detail['options']))];
            }
        }

        return $rules;
    }

    /** @return array<int, callable> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $product = $this->route('product');
            $kept = $product instanceof Product
                ? $product->images()->whereNotIn('id', (array) $this->input('remove_image_ids', []))->count()
                : 0;
            $max = (int) config('catalog.images.max_per_product', 6);

            if ($kept + count((array) $this->file('images', [])) < 1) {
                $validator->errors()->add('images', 'Add at least one photo of the product.');
            }

            if ($kept + count((array) $this->file('images', [])) > $max) {
                $validator->errors()->add('images', "A product can have at most {$max} photos.");
            }

            if ($this->filled('broker_earning_model')) {
                try {
                    app(BrokerPricingService::class)->validateProductTerms(
                        BrokerEarningModel::from((string) $this->input('broker_earning_model')),
                        $this->filled('broker_earning_percent') ? (float) $this->input('broker_earning_percent') : null,
                    );
                } catch (ValidationException $e) {
                    foreach ($e->errors() as $field => $messages) {
                        $validator->errors()->add($field, $messages[0]);
                    }
                }
            }

            foreach ((array) $this->input('variants', []) as $index => $variant) {
                if (blank($variant['size'] ?? null) && blank($variant['color'] ?? null)) {
                    $validator->errors()->add("variants.{$index}.size", 'Give each option a size or a colour.');
                }
            }
        }];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'category.required' => 'Choose a category.',
            'description.required' => 'Describe the product for buyers.',
            'sku.unique' => 'You already use this code on another product.',
            'compare_at_price.gt' => 'The original price must be higher than the selling price.',
            'stock_quantity.required' => 'Enter how many you have in stock.',
            'variants.*.stock_quantity.required' => 'Enter the stock for each option.',
            'images.*.max' => 'Each photo must be smaller than '.round(config('catalog.images.max_kilobytes', 5120) / 1024).' MB.',
            'images.*.mimes' => 'Photos must be JPG, PNG or WebP.',
            'images.*.uploaded' => 'A photo could not be uploaded. It may be too large.',
        ];
    }
}
