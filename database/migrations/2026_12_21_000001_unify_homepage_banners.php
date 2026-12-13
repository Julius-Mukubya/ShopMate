<?php

use App\Models\Banner;
use App\Support\HomepageBanners;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * One banner system. The built-in hero banners, the staff's picture/wording overrides of them ("hero:<slot>" rows) and the
 * older banner list ("home_hero" rows) all become ordinary banner records with a real placement. Nothing is deleted:
 * every existing row and picture is kept, and each built-in banner is given a row so it can be edited, turned off or
 * removed like any other. Also lets a campaign be featured on the homepage, in an order.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('banners', function (Blueprint $table): void {
            if (! Schema::hasColumn('banners', 'cta_label')) {
                $table->string('cta_label', 40)->nullable()->after('subtitle');
            }

            if (! Schema::hasColumn('banners', 'theme')) {
                $table->string('theme', 20)->nullable()->after('placement');
            }

            if (! Schema::hasColumn('banners', 'art')) {
                $table->string('art', 60)->nullable()->after('image_path');
            }
        });

        if (! Schema::hasColumn('campaigns', 'featured_position')) {
            Schema::table('campaigns', function (Blueprint $table): void {
                $table->unsignedInteger('featured_position')->nullable()->after('reviewed_at');
            });
        }

        DB::transaction(function (): void {
            foreach (HomepageBanners::builtIn() as $built) {
                // A second run over a half-finished first one must not add the banner again.
                if (Banner::query()->where('art', $built['art'])->exists()) {
                    continue;
                }

                $old = Banner::query()->where('placement', 'hero:'.$built['slot'])->first();
                $copy = [
                    'placement' => $built['placement'], 'position' => $built['position'], 'theme' => $built['theme'], 'art' => $built['art'],
                ];

                if ($old === null) {
                    // Never changed by staff: the built-in banner, as the homepage showed it.
                    Banner::query()->create([...$copy, 'title' => $built['title'], 'subtitle' => $built['subtitle'], 'cta_label' => $built['cta'],
                        'link_url' => $built['href'], 'is_active' => true]);

                    continue;
                }

                // A staff override: keep it as it was set, filling in what it left to the built-in design.
                $wasShowing = (bool) $old->is_active;
                $old->forceFill([...$copy,
                    'title' => $old->title !== '' ? $old->title : $built['title'],
                    'subtitle' => $old->subtitle ?? $built['subtitle'],
                    'cta_label' => $built['cta'],
                    'link_url' => $old->link_url ?? $built['href'],
                ])->save();

                if (! $wasShowing) {
                    // A switched-off override used to show the built-in banner. Keep that look public, and keep the override off.
                    Banner::query()->create([...$copy, 'title' => $built['title'], 'subtitle' => $built['subtitle'], 'cta_label' => $built['cta'],
                        'link_url' => $built['href'], 'is_active' => true]);
                }
            }

            // The older list was never shown on the homepage. Its banners join the carousel after the built-in ones, switched as they were.
            Banner::query()->where('placement', 'home_hero')->orderBy('position')->get()->each(function (Banner $banner): void {
                $banner->forceFill(['placement' => HomepageBanners::CAROUSEL, 'position' => 100 + (int) $banner->position, 'theme' => $banner->theme ?? 'royal'])->save();
            });
        });
    }

    public function down(): void
    {
        // Rows are kept as they are; only the added columns go.
        Schema::table('banners', function (Blueprint $table): void {
            foreach (['cta_label', 'theme', 'art'] as $column) {
                if (Schema::hasColumn('banners', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        if (Schema::hasColumn('campaigns', 'featured_position')) {
            Schema::table('campaigns', function (Blueprint $table): void {
                $table->dropColumn('featured_position');
            });
        }
    }
};
