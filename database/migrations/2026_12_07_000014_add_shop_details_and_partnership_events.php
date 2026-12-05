<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Batch E. Shop location and pause switch; partnership history. */
return new class extends Migration
{
    public function up(): void
    {
        $columns = [
            'district' => fn (Blueprint $t) => $t->string('district', 100)->nullable(),
            'town' => fn (Blueprint $t) => $t->string('town', 100)->nullable(),
            'latitude' => fn (Blueprint $t) => $t->decimal('latitude', 10, 7)->nullable(),
            'longitude' => fn (Blueprint $t) => $t->decimal('longitude', 10, 7)->nullable(),
            'phone' => fn (Blueprint $t) => $t->string('phone', 32)->nullable(),
            'email' => fn (Blueprint $t) => $t->string('email')->nullable(),
            'status' => fn (Blueprint $t) => $t->string('status', 20)->default('open'),
            'status_reason' => fn (Blueprint $t) => $t->string('status_reason', 500)->nullable(),
        ];

        foreach ($columns as $name => $add) {
            if (! Schema::hasColumn('seller_profiles', $name)) {
                Schema::table('seller_profiles', fn (Blueprint $table) => $add($table));
            }
        }

        if (! Schema::hasTable('partnership_events')) {
            Schema::create('partnership_events', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('broker_application_id')->constrained()->restrictOnDelete();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('type', 30);
                $table->string('from_status', 20)->nullable();
                $table->string('to_status', 20)->nullable();
                $table->string('note', 1000)->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('partnership_events');
        Schema::table('seller_profiles', function (Blueprint $table): void {
            $table->dropColumn(['district', 'town', 'latitude', 'longitude', 'phone', 'email', 'status', 'status_reason']);
        });
    }
};
