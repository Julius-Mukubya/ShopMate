<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\User;
use App\Services\CategoryService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** @extends Section<Category> */
class CategoriesSection extends Section
{
    public function viewers(): array
    {
        return ['operations'];
    }

    public function title(): string
    {
        return 'Categories and Attributes';
    }

    public function description(): string
    {
        return 'The catalogue tree and the details each category asks for. Changes show on the marketplace at once.';
    }

    protected function query(Request $request): Builder
    {
        return Category::query()->whereNull('parent_id')->withCount('children')->orderBy('position');
    }

    public function columns(): array
    {
        return [self::col('name', 'Category'), self::col('subcategories', 'Subcategories', 'count'),
            self::col('products', 'Products', 'count'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'subcategories' => (int) $record->getAttribute('children_count'),
            'products' => DB::table('products')->where('category', $record->slug)->whereNull('archived_at')->count(),
            'status' => $record->is_active ? 'active' : 'off',
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('name', 'like', "%{$term}%");
    }

    public function find(string $id): ?Model
    {
        return Category::query()->with(['children', 'attributes'])->whereNull('parent_id')->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->name,
            'subtitle' => 'Key: '.$record->slug,
            'status' => $record->is_active ? 'active' : 'off',
            'facts' => [['Products on sale', DB::table('products')->where('category', $record->slug)->whereNull('archived_at')->count(), 'count']],
            'tables' => [
                ['title' => 'Subcategories', 'columns' => [self::col('name', 'Name'), self::col('status', 'Status', 'status')],
                    'rows' => $record->children->map(fn (Category $c): array => ['id' => (string) $c->id, 'name' => $c->name, 'status' => $c->is_active ? 'active' : 'off'])->values()->all()],
                ['title' => 'Details asked for', 'columns' => [self::col('name', 'Detail')],
                    'rows' => $record->attributes->map(fn (CategoryAttribute $a): array => ['id' => (string) $a->id, 'name' => (string) (config("catalog.details.{$a->name}.label") ?? $a->name)])->values()->all()],
            ],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations')) {
            return [];
        }

        $details = [];
        foreach ((array) config('catalog.details', []) as $key => $definition) {
            $details[(string) $key] = (string) ($definition['label'] ?? $key);
        }

        return [
            self::action('rename', 'Rename', true, [self::field('name', 'New name')]),
            $record->is_active ? self::action('turn_off', 'Turn off', true, [], true) : self::action('turn_on', 'Turn on'),
            self::action('add_subcategory', 'Add subcategory', false, [self::field('name', 'Subcategory name')]),
            self::action('add_detail', 'Ask for a detail', false, [self::field('detail', 'Detail', 'select', self::options($details))]),
        ];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        $service = app(CategoryService::class);

        return match ($action) {
            'rename' => tap('Renamed.', fn () => $service->update($actor, $record, ['name' => self::input($input, 'name', 120)], self::reason($input))),
            'turn_off' => tap('Turned off.', fn () => $service->update($actor, $record, ['is_active' => false], self::reason($input))),
            'turn_on' => tap('Turned on.', fn () => $service->update($actor, $record, ['is_active' => true], self::reason($input))),
            'add_subcategory' => tap('Subcategory added.', fn () => $service->create($actor, ['name' => self::input($input, 'name', 120), 'parent_id' => $record->id])),
            'add_detail' => tap('Detail added.', fn () => $service->addAttribute($actor, $record, self::input($input, 'detail', 60))),
            default => parent::act($record, $action, $input, $actor),
        };
    }

    public function creator(User $viewer): ?array
    {
        return self::isRole($viewer, 'operations')
            ? ['label' => 'New category', 'fields' => [self::field('name', 'Category name')]]
            : null;
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        app(CategoryService::class)->create($actor, ['name' => self::input($input, 'name', 120)]);

        return 'Category added.';
    }
}
