<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Batch E. The catalogue tree moves from config/catalog.php into data, so
 * operations can manage it. The existing keys are kept as slugs, and the
 * product's category string stays the link, so nothing about existing
 * products changes. The rows are filled from the config file, which is
 * what the marketplace uses today; filling is idempotent.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('categories')) {
            Schema::create('categories', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('parent_id')->nullable()->constrained('categories')->restrictOnDelete();
                $table->string('slug', 120);
                $table->string('name', 120);
                $table->unsignedInteger('position')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->unique(['parent_id', 'slug'], 'categories_parent_slug_unique');
            });
        }

        if (! Schema::hasTable('category_attributes')) {
            Schema::create('category_attributes', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('category_id')->constrained()->cascadeOnDelete();
                $table->string('name', 60);
                $table->unsignedInteger('position')->default(0);
                $table->boolean('is_required')->default(false);
                $table->timestamps();
                $table->unique(['category_id', 'name'], 'category_attributes_category_name_unique');
            });
        }

        $now = now();
        $position = 0;

        foreach ((array) config('catalog.categories', []) as $slug => $definition) {
            $id = DB::table('categories')->whereNull('parent_id')->where('slug', $slug)->value('id');

            if ($id === null) {
                $id = DB::table('categories')->insertGetId([
                    'slug' => $slug, 'name' => $definition['name'], 'position' => $position,
                    'is_active' => true, 'created_at' => $now, 'updated_at' => $now,
                ]);
            }

            foreach (array_values($definition['subcategories'] ?? []) as $index => $name) {
                DB::table('categories')->insertOrIgnore([
                    'parent_id' => $id, 'slug' => $name, 'name' => $name, 'position' => $index,
                    'is_active' => true, 'created_at' => $now, 'updated_at' => $now,
                ]);
            }

            foreach (array_values($definition['details'] ?? []) as $index => $name) {
                DB::table('category_attributes')->insertOrIgnore([
                    'category_id' => $id, 'name' => $name, 'position' => $index,
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }

            $position++;
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('category_attributes');
        // Subcategories point at their parent; drop the tree as one.
        Schema::withoutForeignKeyConstraints(fn () => Schema::dropIfExists('categories'));
    }
};
