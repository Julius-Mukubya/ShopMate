<?php

namespace App\Services;

use App\Models\AdminAction;
use App\Models\Category;
use App\Models\CategoryAttribute;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * The catalogue tree, kept in the database and managed by operations.
 * Every existing reader of config('catalog.categories') keeps working:
 * at boot the active tree is laid over that config key.
 */
class CategoryService
{
    private const CACHE_KEY = 'catalog.categories.tree.v1';

    /** Replaces config('catalog.categories') with the active tree from the database. */
    public static function applyToConfig(): void
    {
        try {
            $cached = Cache::get(self::CACHE_KEY);
            $tree = is_array($cached) ? $cached : null;

            if ($tree === null) {
                // Before the migration runs there is nothing to cache.
                if (! Schema::hasTable('categories') || DB::table('categories')->doesntExist()) {
                    return;
                }

                $tree = self::tree();
                Cache::forever(self::CACHE_KEY, $tree);
            }
        } catch (Throwable) {
            return;
        }

        if ($tree !== []) {
            config(['catalog.categories' => $tree]);
        }
    }

    /** @return array<string, array{name: string, subcategories: list<string>, details: list<string>}> */
    public static function tree(): array
    {
        $tree = [];

        $roots = Category::query()->whereNull('parent_id')->where('is_active', true)
            ->orderBy('position')->orderBy('id')
            ->with(['children' => fn ($q) => $q->where('is_active', true), 'attributes'])
            ->get();

        foreach ($roots as $root) {
            $tree[$root->slug] = [
                'name' => $root->name,
                'subcategories' => array_values($root->children->map(fn (Category $child): string => $child->name)->all()),
                'details' => array_values($root->attributes->map(fn (CategoryAttribute $detail): string => $detail->name)->all()),
            ];
        }

        return $tree;
    }

    public static function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    /** @param  array{name: string, parent_id?: int|null}  $data */
    public function create(User $actor, array $data): Category
    {
        $parentId = $data['parent_id'] ?? null;
        $slug = $parentId === null ? Str::slug($data['name']) : $data['name'];

        if (Category::query()->where('parent_id', $parentId)->where('slug', $slug)->exists()) {
            throw ValidationException::withMessages(['name' => 'A category with this name already exists here.']);
        }

        $category = Category::query()->create([
            'parent_id' => $parentId,
            'slug' => $slug,
            'name' => $data['name'],
            'position' => (int) Category::query()->where('parent_id', $parentId)->max('position') + 1,
            'is_active' => true,
        ]);

        AdminAction::record($actor, 'category_changed', null, ['change' => 'created', 'name' => $category->name], $category);
        self::forget();

        return $category;
    }

    /**
     * Renames a category or turns it on or off. The slug never changes,
     * because products store it.
     *
     * @param  array{name?: string, is_active?: bool}  $data
     */
    public function update(User $actor, Category $category, array $data, string $reason): Category
    {
        if (isset($data['is_active']) && ! $data['is_active'] && $category->parent_id === null
            && DB::table('products')->where('category', $category->slug)->whereNull('archived_at')->exists()) {
            throw ValidationException::withMessages(['category' => 'This category still has products on sale. Move or archive them first.']);
        }

        $before = $category->only(['name', 'is_active']);
        $category->fill($data)->save();

        AdminAction::record($actor, 'category_changed', null, ['before' => $before, 'after' => $category->only(['name', 'is_active'])], $category, $reason);
        self::forget();

        return $category;
    }

    public function addAttribute(User $actor, Category $category, string $name): CategoryAttribute
    {
        $known = array_keys((array) config('catalog.details', []));

        if (! in_array($name, $known, true)) {
            throw ValidationException::withMessages(['name' => 'Choose one of the product details the catalogue knows.']);
        }

        $attribute = CategoryAttribute::query()->firstOrCreate(
            ['category_id' => $category->id, 'name' => $name],
            ['position' => (int) $category->attributes()->max('position') + 1],
        );

        AdminAction::record($actor, 'category_changed', null, ['change' => 'detail added', 'detail' => $name], $category);
        self::forget();

        return $attribute;
    }
}
