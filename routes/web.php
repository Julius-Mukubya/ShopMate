<?php

use App\Http\Controllers\Admin\OperationsModerationController;
use App\Http\Controllers\Admin\WorkspaceController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MarketplacePagesController;
use App\Http\Controllers\ProductCatalogController;
use App\Http\Controllers\Seller\ProductController;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->name('home');
Route::get('category', [MarketplacePagesController::class, 'categoryIndex'])->name('categories.index');
Route::get('category/{category}', [MarketplacePagesController::class, 'category'])
    ->where('category', '[a-z-]+')
    ->name('categories.show');
Route::get('suppliers', [MarketplacePagesController::class, 'suppliers'])->name('suppliers.index');
Route::get('suppliers/{supplierId}', [MarketplacePagesController::class, 'supplierDetail'])
    ->whereNumber('supplierId')
    ->name('suppliers.show');
Route::get('requests', [MarketplacePagesController::class, 'requests'])->name('requests.index');
Route::get('requests/{requestId}', [MarketplacePagesController::class, 'requestDetail'])
    ->whereNumber('requestId')
    ->name('requests.show');
Route::get('products', [MarketplacePagesController::class, 'products'])->name('catalog.index');
Route::get('product/{productId}', [MarketplacePagesController::class, 'productDetail'])
    ->whereNumber('productId')
    ->name('catalog.product.show');
Route::get('products/{slug}', [ProductCatalogController::class, 'show'])
    ->where('slug', '[a-z0-9-]+')
    ->name('products.show');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::middleware('role:seller')->prefix('seller')->name('seller.')->group(function () {
        Route::get('dashboard', [ProductController::class, 'dashboard'])->name('dashboard');
        Route::post('dashboard/products', [ProductController::class, 'store'])->name('dashboard.products.store');
        Route::get('products', [ProductController::class, 'index'])->name('products.index');
        Route::post('products', [ProductController::class, 'store'])->name('products.store');
    });

    Route::prefix('admin')->name('admin.')->group(function () {
        Route::middleware('role:superadmin')->group(function () {
            Route::get('dashboard', [WorkspaceController::class, 'superadmin'])->name('dashboard');
        });

        Route::middleware('role:superadmin,operations')
            ->prefix('operations')
            ->name('operations.')
            ->group(function () {
                Route::get('/', [WorkspaceController::class, 'operations'])->name('dashboard');
                Route::get('moderation', [OperationsModerationController::class, 'index'])
                    ->name('moderation.index');
                Route::post('products/{product}/approve', [OperationsModerationController::class, 'approve'])
                    ->name('products.approve');
                Route::post('products/{product}/reject', [OperationsModerationController::class, 'reject'])
                    ->name('products.reject');
                Route::post('dashboard/products/{product}/approve', [OperationsModerationController::class, 'approve'])
                    ->name('dashboard.products.approve');
                Route::post('dashboard/products/{product}/reject', [OperationsModerationController::class, 'reject'])
                    ->name('dashboard.products.reject');
            });

        Route::middleware('role:superadmin,support')
            ->get('support', [WorkspaceController::class, 'support'])
            ->name('support.dashboard');

        Route::middleware('role:superadmin,finance')
            ->get('finance', [WorkspaceController::class, 'finance'])
            ->name('finance.dashboard');
    });
});

require __DIR__.'/settings.php';
