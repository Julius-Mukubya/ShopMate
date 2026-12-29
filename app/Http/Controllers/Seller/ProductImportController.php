<?php

namespace App\Http\Controllers\Seller;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Adds many products from a CSV file. Each row is checked like the product
 * form; good rows are saved (as drafts that go live once they are complete) and the
 * rest are reported with their row number. Photos are added afterwards.
 */
class ProductImportController extends Controller
{
    private const MAX_ROWS = 200;

    /** Columns of the template, in order. */
    private const COLUMNS = [
        'name', 'category', 'type', 'description', 'price', 'original_price',
        'stock', 'smallest_order', 'sku', 'package_weight_kg', 'delivery_note',
    ];

    public function template(): StreamedResponse
    {
        return response()->streamDownload(function (): void {
            $out = fopen('php://output', 'w') ?: throw new \RuntimeException('The download could not be started.');
            fputcsv($out, self::COLUMNS);
            fputcsv($out, ['Steel toolbox', 'Tools & Hardware', 'Hand tools', 'Strong steel box for a workshop', '90000', '', '8', '1', 'TB-100', '5', 'Ready to dispatch within a day']);
            fclose($out);
        }, 'aire-products-template.csv', ['Content-Type' => 'text/csv']);
    }

    public function store(Request $request): JsonResponse
    {
        $seller = $request->user();
        abort_unless($seller instanceof User, 403);

        $request->validate(['file' => ['required', 'file', 'max:1024', 'mimes:csv,txt']]);

        $handle = fopen((string) $request->file('file')?->getRealPath(), 'r');
        abort_if($handle === false, 422, 'The file could not be read.');

        $header = array_map(fn ($cell): string => strtolower(trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $cell))), (array) fgetcsv($handle));

        if (! in_array('name', $header, true) || ! in_array('price', $header, true)) {
            fclose($handle);

            return response()->json(['message' => 'The first row must hold the column names. Download the template to see them.', 'errors' => ['file' => ['The first row must hold the column names.']]], 422);
        }

        $created = 0;
        $errors = [];
        $row = 1;
        $seenSkus = [];

        while (($cells = fgetcsv($handle)) !== false) {
            $row++;

            if ($cells === [null] || implode('', array_map('strval', $cells)) === '') {
                continue;
            }

            if ($row - 1 > self::MAX_ROWS) {
                $errors[] = ['row' => $row, 'message' => 'Only the first '.self::MAX_ROWS.' rows are imported. Upload the rest in another file.'];
                break;
            }

            $values = [];

            foreach ($header as $index => $column) {
                $values[$column] = trim((string) ($cells[$index] ?? ''));
            }

            $problem = $this->import($seller, $values, $seenSkus);

            if ($problem === null) {
                $created++;
            } else {
                $errors[] = ['row' => $row, 'message' => $problem];
            }
        }

        fclose($handle);

        return response()->json(['created' => $created, 'skipped' => count($errors), 'errors' => $errors]);
    }

    /**
     * Saves one row. Returns the reason it was left out, or null when saved.
     *
     * @param  array<string, string>  $values
     * @param  array<string, true>  $seenSkus
     */
    private function import(User $seller, array $values, array &$seenSkus): ?string
    {
        $category = $this->category($values['category'] ?? '');
        $sku = ($values['sku'] ?? '') === '' ? null : $values['sku'];

        $data = [
            'name' => $values['name'] ?? '',
            'category' => $category,
            'subcategory' => ($values['type'] ?? '') === '' ? null : $values['type'],
            'description' => ($values['description'] ?? '') === '' ? null : $values['description'],
            'price' => $values['price'] ?? '',
            'compare_at_price' => ($values['original_price'] ?? '') === '' ? null : $values['original_price'],
            'stock_quantity' => $values['stock'] ?? '',
            'min_order_quantity' => ($values['smallest_order'] ?? '') === '' ? 1 : $values['smallest_order'],
            'sku' => $sku,
            'package_weight_kg' => ($values['package_weight_kg'] ?? '') === '' ? null : $values['package_weight_kg'],
            'delivery_note' => ($values['delivery_note'] ?? '') === '' ? null : $values['delivery_note'],
        ];

        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', Rule::in(array_keys(config('catalog.categories')))],
            'subcategory' => ['nullable', Rule::in(config("catalog.categories.{$category}.subcategories", []))],
            'description' => ['nullable', 'string', 'max:5000'],
            'price' => ['required', 'numeric', 'min:1', 'max:9999999999'],
            'compare_at_price' => ['nullable', 'numeric', 'gt:price', 'max:9999999999'],
            'stock_quantity' => ['required', 'integer', 'min:0', 'max:1000000'],
            'min_order_quantity' => ['integer', 'min:1', 'max:1000'],
            'sku' => ['nullable', 'string', 'max:60', Rule::unique('products', 'sku')->where('seller_id', $seller->id)],
            'package_weight_kg' => ['nullable', 'numeric', 'min:0', 'max:99999'],
            'delivery_note' => ['nullable', 'string', 'max:500'],
        ], [
            'category.required' => 'Category not recognised. Use a name from the template.',
            'category.in' => 'Category not recognised. Use a name from the template.',
            'subcategory.in' => 'This type does not belong to the category.',
            'sku.unique' => 'You already use this code on another product.',
            'compare_at_price.gt' => 'The original price must be higher than the price.',
        ]);

        if ($validator->fails()) {
            return $validator->errors()->first();
        }

        if ($sku !== null && isset($seenSkus[$sku])) {
            return 'This code appears twice in the file.';
        }

        DB::transaction(fn () => $seller->products()->create([
            ...$validator->validated(),
            'status' => ProductStatus::Incomplete,
        ]));

        if ($sku !== null) {
            $seenSkus[$sku] = true;
        }

        return null;
    }

    /** A category by its stored key or its name, ignoring case. */
    private function category(string $given): ?string
    {
        $given = mb_strtolower(trim($given));

        foreach ((array) config('catalog.categories') as $key => $category) {
            if ($given === mb_strtolower((string) $key) || $given === mb_strtolower((string) $category['name'])) {
                return (string) $key;
            }
        }

        return null;
    }
}
