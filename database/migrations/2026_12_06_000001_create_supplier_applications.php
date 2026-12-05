<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /*
     * MariaDB and MySQL refuse an identifier longer than 64 characters, which
     * SQLite (used by the tests) does not. Every index below has a short,
     * explicit name for that reason. Deployment 33 failed on the long default
     * name of the documents index, leaving the first two tables behind, so
     * each step here can also be run over what that attempt left: tables that
     * already exist are kept, and only what is missing is added.
     */
    public function up(): void
    {
        if (! Schema::hasTable('supplier_applications')) {
            $this->createApplications();
        }

        // Identity and business papers. Stored on a private disk and only
        // ever sent out by a controller that checks who is asking.
        if (! Schema::hasTable('supplier_application_documents')) {
            Schema::create('supplier_application_documents', function (Blueprint $table) {
                $table->id();
                $table->foreignId('supplier_application_id')->constrained()->cascadeOnDelete();
                $table->string('type', 30);
                $table->string('disk', 30);
                $table->string('path');
                $table->string('original_name', 150);
                $table->string('mime', 60);
                $table->unsignedInteger('size');
                $table->timestamps();
            });
        }

        if (! Schema::hasIndex('supplier_application_documents', 'sa_documents_application_type_index')) {
            Schema::table('supplier_application_documents', function (Blueprint $table) {
                $table->index(['supplier_application_id', 'type'], 'sa_documents_application_type_index');
            });
        }

        // Everything that happened to an application: who, what and why.
        if (! Schema::hasTable('supplier_application_events')) {
            Schema::create('supplier_application_events', function (Blueprint $table) {
                $table->id();
                $table->foreignId('supplier_application_id')->constrained()->cascadeOnDelete();
                $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('type', 30);
                $table->string('from_status', 24)->nullable();
                $table->string('to_status', 24)->nullable();
                $table->string('note', 1000)->nullable();
                $table->json('meta')->nullable();
                $table->timestamp('created_at')->useCurrent();
            });
        }

        if (! Schema::hasIndex('supplier_application_events', 'sa_events_application_created_index')) {
            Schema::table('supplier_application_events', function (Blueprint $table) {
                $table->index(['supplier_application_id', 'created_at'], 'sa_events_application_created_index');
            });
        }
    }

    private function createApplications(): void
    {
        Schema::create('supplier_applications', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 20)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('status', 24)->default('draft')->index();
            $table->unsignedTinyInteger('current_step')->default(1);

            // Step 1: the business.
            $table->string('shop_name', 120)->nullable();
            $table->string('business_phone', 20)->nullable();
            $table->string('category', 60)->nullable();
            $table->string('operation_type', 20)->nullable();
            $table->string('logo_path')->nullable();
            $table->text('description')->nullable();
            $table->string('business_email')->nullable();
            $table->json('social_links')->nullable();

            // Step 2: where it is.
            $table->string('district', 100)->nullable();
            $table->string('town', 100)->nullable();
            $table->string('street', 150)->nullable();
            $table->string('address', 255)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();

            // Step 3: who runs it, and proof.
            $table->string('legal_name', 150)->nullable();
            $table->date('date_of_birth')->nullable();
            $table->string('nationality', 60)->nullable();
            $table->string('relationship', 24)->nullable();
            $table->boolean('phone_verified')->default(false);
            $table->string('id_type', 24)->nullable();
            $table->string('id_number', 40)->nullable();
            $table->boolean('is_registered')->nullable();
            $table->string('registered_name', 150)->nullable();
            $table->string('registration_number', 60)->nullable();
            $table->string('tin', 20)->nullable();
            $table->string('licences', 500)->nullable();

            // Step 4: the agreement, and what happened to it.
            $table->timestamp('terms_accepted_at')->nullable();
            $table->string('terms_version', 20)->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->string('review_note', 1000)->nullable();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('supplier_application_events');
        Schema::dropIfExists('supplier_application_documents');
        Schema::dropIfExists('supplier_applications');
    }
};
