<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Batch D. Broker onboarding reuses the application, document and event
 * tables as a separate process (kind = broker). A broker profile is the
 * broker's public identity; document reviews record who checked what.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('supplier_applications', 'kind')) {
            Schema::table('supplier_applications', function (Blueprint $table): void {
                $table->string('kind', 12)->default('supplier');
            });
        }

        Schema::table('supplier_applications', function (Blueprint $table): void {
            if (! Schema::hasIndex('supplier_applications', 'supplier_applications_kind_status_index')) {
                $table->index(['kind', 'status'], 'supplier_applications_kind_status_index');
            }
        });

        if (! Schema::hasTable('broker_profiles')) {
            Schema::create('broker_profiles', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('user_id')->unique()->constrained()->restrictOnDelete();
                $table->foreignId('supplier_application_id')->nullable()->constrained()->nullOnDelete();
                $table->string('display_name');
                $table->string('slug')->unique();
                $table->text('bio')->nullable();
                $table->string('phone', 32)->nullable();
                $table->string('district', 100)->nullable();
                $table->string('town', 100)->nullable();
                $table->string('status', 20)->default('active');
                $table->boolean('needs_completion')->default(false);
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('document_reviews')) {
            Schema::create('document_reviews', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('supplier_application_document_id');
                $table->foreign('supplier_application_document_id', 'doc_reviews_document_fk')
                    ->references('id')->on('supplier_application_documents')->cascadeOnDelete();
                $table->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('result', 20);
                $table->string('note', 1000)->nullable();
                $table->date('expires_on')->nullable();
                $table->timestamp('created_at')->useCurrent();
                $table->index('supplier_application_document_id', 'doc_reviews_document_index');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('document_reviews');
        Schema::dropIfExists('broker_profiles');
        Schema::table('supplier_applications', function (Blueprint $table): void {
            $table->dropIndex('supplier_applications_kind_status_index');
            $table->dropColumn('kind');
        });
    }
};
