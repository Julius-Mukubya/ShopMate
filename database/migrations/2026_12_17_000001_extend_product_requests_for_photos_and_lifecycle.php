<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('sourcing_requests', 'expires_at')) {
            Schema::table('sourcing_requests', function (Blueprint $table): void {
                $table->string('subcategory', 100)->nullable()->after('category');
                $table->timestamp('expires_at')->nullable()->after('status');
                $table->timestamp('cancelled_at')->nullable()->after('expires_at');
                $table->timestamp('completed_at')->nullable()->after('cancelled_at');
                $table->unsignedTinyInteger('renewed_count')->default(0)->after('completed_at');
                $table->timestamp('material_edited_at')->nullable()->after('renewed_count');
            });
        }

        if (! Schema::hasIndex('sourcing_requests', 'sourcing_requests_status_expires_index')) {
            Schema::table('sourcing_requests', function (Blueprint $table): void {
                $table->index(['status', 'expires_at'], 'sourcing_requests_status_expires_index');
            });
        }

        // Requests that are still open when this runs get a full period from today. Nothing else about them changes,
        // and requests that were accepted or closed under the earlier version keep their status as it was.
        DB::table('sourcing_requests')->whereNull('expires_at')->whereIn('status', ['open', 'offers_received'])
            ->update(['expires_at' => now()->addDays(max(1, (int) config('marketplace.requests.expiry_days', 30)))]);

        if (! Schema::hasTable('request_images')) {
            Schema::create('request_images', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('sourcing_request_id')->constrained('sourcing_requests')->cascadeOnDelete();
                $table->string('disk', 40);
                $table->string('path');
                $table->string('thumbnail_path');
                $table->unsignedSmallInteger('position')->default(0);
                $table->timestamp('created_at')->useCurrent();
                $table->index(['sourcing_request_id', 'position'], 'request_images_request_position_index');
            });
        }

        if (! Schema::hasColumn('request_offers', 'active_slot')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                // 1 while the offer is live, empty otherwise: with the unique key it allows one live offer per trader per request.
                $table->unsignedTinyInteger('active_slot')->nullable()->after('status');
                $table->timestamp('withdrawn_at')->nullable()->after('active_slot');
                // Set when the request changed in a way that needs the trader to confirm the offer again.
                $table->timestamp('reconfirm_required_at')->nullable()->after('withdrawn_at');
            });
        }

        // Offers sent under the earlier version are left as they are, so a trader who sent several keeps them all.
        // Only the newest waiting offer per trader and request takes the live slot.
        $newest = DB::table('request_offers')->where('status', 'pending')->whereNull('active_slot')
            ->selectRaw('max(id) as id')->groupBy('sourcing_request_id', 'user_id')->pluck('id');

        foreach ($newest->chunk(500) as $ids) {
            DB::table('request_offers')->whereIn('id', $ids->all())->update(['active_slot' => 1]);
        }

        if (! Schema::hasIndex('request_offers', 'request_offers_active_unique')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->unique(['sourcing_request_id', 'user_id', 'active_slot'], 'request_offers_active_unique');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasIndex('request_offers', 'request_offers_active_unique')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->dropUnique('request_offers_active_unique');
            });
        }

        if (Schema::hasColumn('request_offers', 'active_slot')) {
            Schema::table('request_offers', function (Blueprint $table): void {
                $table->dropColumn(['active_slot', 'withdrawn_at', 'reconfirm_required_at']);
            });
        }

        Schema::dropIfExists('request_images');

        if (Schema::hasIndex('sourcing_requests', 'sourcing_requests_status_expires_index')) {
            Schema::table('sourcing_requests', function (Blueprint $table): void {
                $table->dropIndex('sourcing_requests_status_expires_index');
            });
        }

        if (Schema::hasColumn('sourcing_requests', 'expires_at')) {
            Schema::table('sourcing_requests', function (Blueprint $table): void {
                $table->dropColumn(['subcategory', 'expires_at', 'cancelled_at', 'completed_at', 'renewed_count', 'material_edited_at']);
            });
        }
    }
};
