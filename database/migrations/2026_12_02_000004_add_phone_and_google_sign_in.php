<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sign in with a phone number (SMS code) or Google, as well as email.
 * A phone account may have no email, so email becomes optional.
 * `mobile_number` is the verified sign-in number; the older `phone` column
 * stays the delivery contact.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->change();
            $table->string('mobile_number', 20)->nullable()->unique()->after('email');
            $table->timestamp('mobile_verified_at')->nullable()->after('mobile_number');
            $table->string('google_id')->nullable()->unique()->after('mobile_verified_at');
        });

        Schema::create('phone_codes', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 20)->index();
            // "login" or "register": a code only works for what it was sent for.
            $table->string('purpose', 20);
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamp('created_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('phone_codes');

        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['mobile_number']);
            $table->dropUnique(['google_id']);
            $table->dropColumn(['mobile_number', 'mobile_verified_at', 'google_id']);
        });
    }
};
