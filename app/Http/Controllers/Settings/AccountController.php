<?php

namespace App\Http\Controllers\Settings;

use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Controller;
use App\Models\NotificationPreference;
use App\Models\User;
use App\Models\UserAddress;
use App\Notifications\AppNotice;
use App\Services\AccountClosureService;
use App\Services\AddressService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The account holder's own settings beyond the profile: closing the
 * account, saved delivery addresses and in-app notification choices.
 */
class AccountController extends Controller
{
    use PasswordValidationRules;

    /**
     * Closes an account that has history and so cannot be deleted. Orders,
     * payouts and audit records are kept; contact details are removed.
     */
    public function close(Request $request, AccountClosureService $closure): RedirectResponse
    {
        $user = $this->user($request);
        $validated = $request->validate([
            'password' => $this->currentPasswordRules(),
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $closure->close($user, null, trim((string) ($validated['reason'] ?? '')) ?: 'Closed by the account holder.');

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    public function addresses(Request $request): Response
    {
        $user = $this->user($request);

        return Inertia::render('settings/addresses', [
            'addresses' => $user->addresses()->orderByDesc('is_default')->orderBy('id')->get()
                ->map(fn (UserAddress $a): array => [
                    'id' => $a->id,
                    'label' => $a->label,
                    'recipientName' => $a->recipient_name,
                    'phone' => $a->phone,
                    'address' => $a->address,
                    'city' => $a->city,
                    'district' => $a->district,
                    'isDefault' => $a->is_default,
                ])->values(),
            'max' => AddressService::MAX,
        ]);
    }

    public function storeAddress(Request $request, AddressService $addresses): RedirectResponse
    {
        $addresses->save($this->user($request), $this->addressInput($request));

        return back()->with('success', 'Address saved.');
    }

    public function updateAddress(Request $request, UserAddress $address, AddressService $addresses): RedirectResponse
    {
        $addresses->save($this->user($request), $this->addressInput($request), $address);

        return back()->with('success', 'Address saved.');
    }

    public function destroyAddress(Request $request, UserAddress $address, AddressService $addresses): RedirectResponse
    {
        $addresses->remove($this->user($request), $address);

        return back()->with('success', 'Address removed.');
    }

    public function notifications(Request $request): Response
    {
        $topics = NotificationPreference::topicsFor($this->user($request));

        return Inertia::render('settings/notifications', ['topics' => $topics]);
    }

    public function updateNotifications(Request $request): RedirectResponse
    {
        $user = $this->user($request);
        $validated = $request->validate([
            'topics' => ['required', 'array'],
            // A topic is either a plain yes/no for the bell (the earlier form) or both choices.
            'topics.*' => ['required'],
            'topics.*.in_app' => ['boolean'],
            'topics.*.push' => ['boolean'],
        ]);

        foreach (AppNotice::TOPICS as $topic => $label) {
            if (! array_key_exists($topic, $validated['topics'])) {
                continue;
            }

            $choice = is_array($validated['topics'][$topic]) ? $validated['topics'][$topic] : ['in_app' => (bool) $validated['topics'][$topic]];
            $essential = in_array($topic, AppNotice::ESSENTIAL, true);
            NotificationPreference::query()->updateOrCreate(
                ['user_id' => $user->id, 'topic' => $topic],
                [
                    // A notice about an order, payment, dispute, application or ticket always reaches the bell.
                    'in_app' => $essential ? true : (bool) ($choice['in_app'] ?? true),
                    'push' => (bool) ($choice['push'] ?? true),
                    'email' => false,
                    'sms' => false,
                ],
            );
        }

        return back()->with('success', 'Notification choices saved.');
    }

    /**
     * @return array{label: string|null, recipient_name: string|null, phone: string, address: string, city: string, district: string|null, is_default: bool}
     */
    private function addressInput(Request $request): array
    {
        $v = $request->validate([
            'label' => ['nullable', 'string', 'max:40'],
            'recipient_name' => ['nullable', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:20'],
            'address' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'is_default' => ['nullable', 'boolean'],
        ]);

        return [
            'label' => isset($v['label']) ? (string) $v['label'] : null,
            'recipient_name' => isset($v['recipient_name']) ? (string) $v['recipient_name'] : null,
            'phone' => (string) $v['phone'],
            'address' => (string) $v['address'],
            'city' => (string) $v['city'],
            'district' => isset($v['district']) ? (string) $v['district'] : null,
            'is_default' => (bool) ($v['is_default'] ?? false),
        ];
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
