<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Stock across all suppliers, counted once: broker listings use the
 * supplier's stock, never a copy. Suppliers change stock; staff look.
 *
 * @extends Section<Product>
 */
class InventorySection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Inventory Oversight';
    }

    public function description(): string
    {
        return 'Stock across all suppliers, counted once, with every movement.';
    }

    protected function query(Request $request): Builder
    {
        return Product::query()->with('seller:id,name')->whereNull('archived_at')->whereNotNull('stock_quantity')->orderBy('stock_quantity');
    }

    public function columns(): array
    {
        return [self::col('name', 'Product'), self::col('owner', 'Supplier'), self::col('stock', 'In stock', 'count'),
            self::col('held', 'Held for unpaid orders', 'count'), self::col('status', 'Level', 'status')];
    }

    protected function row(Model $record): array
    {
        $held = (int) DB::table('stock_reservations')->where('product_id', $record->id)->where('status', 'active')->where('expires_at', '>', now())->sum('quantity');
        $stock = (int) $record->stock_quantity;

        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'owner' => $record->seller->name,
            'stock' => $stock,
            'held' => $held,
            'status' => $stock <= 0 ? 'out_of_stock' : ($stock <= 5 ? 'low' : 'ok'),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'level', 'label' => 'Level', 'options' => self::options(['out' => 'Out of stock', 'low' => 'Low (5 or fewer)'])]];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('name', 'like', "%{$term}%");
    }

    protected function filter(Builder $query, array $chosen): void
    {
        match ($chosen['level'] ?? null) {
            'out' => $query->where('stock_quantity', '<=', 0),
            'low' => $query->whereBetween('stock_quantity', [1, 5]),
            default => null,
        };
    }

    public function summary(User $viewer): array
    {
        $tracked = Product::query()->whereNull('archived_at')->whereNotNull('stock_quantity');

        return [
            ['label' => 'Products with stock counts', 'value' => (clone $tracked)->count(), 'kind' => 'count'],
            ['label' => 'Out of stock', 'value' => (clone $tracked)->where('stock_quantity', '<=', 0)->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Units in stock', 'value' => (int) (clone $tracked)->sum('stock_quantity'), 'kind' => 'count'],
            ['label' => 'Movements in 7 days', 'value' => InventoryMovement::query()->where('created_at', '>=', now()->subDays(7))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Product::query()->with('seller')->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->name,
            'subtitle' => 'Supplier: '.$record->seller->name,
            'facts' => [
                ['In stock', $record->stock_quantity ?? 'Not tracked', 'text'],
                ['SKU', $record->sku ?? '—', 'text'],
                ['Warning level set by the supplier', $record->low_stock_threshold ?? '—', 'text'],
            ],
            'tables' => [[
                'title' => 'Movements',
                'columns' => [self::col('at', 'When', 'datetime'), self::col('type', 'Why'), self::col('quantity', 'Change', 'count'), self::col('balance', 'Balance after', 'count'), self::col('by', 'By'), self::col('note', 'Reason')],
                'rows' => InventoryMovement::query()->with('actor:id,name')->where('product_id', $record->id)->latest('id')->limit(50)->get()
                    ->map(fn (InventoryMovement $m): array => ['id' => (string) $m->id, 'at' => self::isoDate($m->created_at), 'type' => str_replace('_', ' ', $m->type), 'quantity' => $m->quantity, 'balance' => $m->balance_after, 'by' => $m->actor_id === null ? '—' : $m->actor->name, 'note' => $m->note ?? '—'])->all(),
            ]],
        ];
    }
}
