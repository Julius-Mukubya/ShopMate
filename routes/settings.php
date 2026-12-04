<?php

use App\Http\Controllers\Settings\AccountController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    Route::post('settings/profile/close', [AccountController::class, 'close'])->middleware('throttle:6,1')->name('profile.close');
    Route::get('settings/addresses', [AccountController::class, 'addresses'])->name('addresses.index');
    Route::post('settings/addresses', [AccountController::class, 'storeAddress'])->name('addresses.store');
    Route::patch('settings/addresses/{address}', [AccountController::class, 'updateAddress'])->whereNumber('address')->name('addresses.update');
    Route::delete('settings/addresses/{address}', [AccountController::class, 'destroyAddress'])->whereNumber('address')->name('addresses.destroy');
    Route::get('settings/notifications', [AccountController::class, 'notifications'])->name('notification-preferences.edit');
    Route::patch('settings/notifications', [AccountController::class, 'updateNotifications'])->name('notification-preferences.update');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');
