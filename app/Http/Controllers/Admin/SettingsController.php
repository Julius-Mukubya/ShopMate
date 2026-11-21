<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'platform_fee_percent' => ['required', 'numeric', 'min:0', 'max:50'],
            'broker_markup_cap' => ['required', 'numeric', 'min:0', 'max:100'],
            'payout_schedule' => ['required', 'string', 'max:100'],
            'support_email' => ['required', 'email', 'max:255'],
        ]);

        PlatformSetting::setValue('platform_fee_percent', $validated['platform_fee_percent']);
        PlatformSetting::setValue('broker_markup_cap', $validated['broker_markup_cap']);
        PlatformSetting::setValue('payout_schedule', $validated['payout_schedule']);
        PlatformSetting::setValue('support_email', $validated['support_email']);

        return back()->with('success', 'Platform settings updated.');
    }
}
