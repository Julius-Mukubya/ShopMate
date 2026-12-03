<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The superadmin turns selling and broker access on or off, changes staff
 * roles and suspends accounts. Every change is written to admin_actions.
 */
class UserAccessController extends Controller
{
    public function selling(Request $request, User $user): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: false);

        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'shop_name' => ['nullable', 'string', 'max:120'],
            'location' => ['nullable', 'string', 'max:120'],
        ]);
        $enabled = (bool) $validated['enabled'];

        if ($enabled && $user->sellerProfile === null && blank($validated['shop_name'] ?? null)) {
            throw ValidationException::withMessages(['shop_name' => 'Give the shop a name.']);
        }

        DB::transaction(function () use ($actor, $user, $enabled, $validated): void {
            if ($enabled) {
                $user->can_sell = true;
                $profile = $user->sellerProfile ?? SellerProfile::query()->create([
                    'user_id' => $user->id,
                    'business_name' => trim((string) $validated['shop_name']),
                    'location' => $validated['location'] ?? null,
                ]);
                $details = ['shop' => $profile->business_name];
            } else {
                // Products stay in the shop but stop showing and selling.
                $user->can_sell = false;
                $details = $user->role === UserRole::Seller ? ['role' => 'Seller → Customer'] : [];
                if ($user->role === UserRole::Seller) {
                    $user->role = UserRole::Customer;
                }
            }
            $user->save();

            AdminAction::record($actor, $enabled ? 'selling_on' : 'selling_off', $user, $details);
        });

        return back()->with('success', $enabled
            ? "{$user->name} can now sell."
            : "{$user->name} can no longer sell. Their products are hidden.");
    }

    public function broker(Request $request, User $user): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: false);

        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];

        DB::transaction(function () use ($actor, $user, $enabled): void {
            $details = [];
            $user->can_broker = $enabled;
            if (! $enabled && $user->role === UserRole::Broker) {
                $user->role = UserRole::Customer;
                $details = ['role' => 'Broker → Customer'];
            }
            $user->save();

            AdminAction::record($actor, $enabled ? 'broker_on' : 'broker_off', $user, $details);
        });

        return back()->with('success', $enabled
            ? "{$user->name} can now broker."
            : "{$user->name} can no longer broker. Their listings stop selling.");
    }

    public function role(Request $request, User $user): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: true);

        $role = UserRole::from($request->validate([
            'role' => ['required', Rule::in(['customer', 'operations', 'support', 'finance'])],
        ])['role']);

        if ($role !== UserRole::Customer && ($user->canSell() || $user->canBroker())) {
            throw ValidationException::withMessages([
                'role' => 'Turn off selling and broker access before making this person staff.',
            ]);
        }

        if ($role === $user->role) {
            return back();
        }

        DB::transaction(function () use ($actor, $user, $role): void {
            $from = $user->role;
            // Keep what a seller or broker could do when the role word changes.
            if ($from === UserRole::Seller) {
                $user->can_sell = true;
            }
            if ($from === UserRole::Broker) {
                $user->can_broker = true;
            }
            $user->role = $role;
            $user->save();

            AdminAction::record($actor, 'role_changed', $user, ['from' => $from->label(), 'to' => $role->label()]);
        });

        return back()->with('success', "{$user->name} is now {$role->label()}.");
    }

    public function suspend(Request $request, User $user): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: true);

        $validated = $request->validate([
            'suspended' => ['required', 'boolean'],
            'reason' => ['nullable', 'required_if:suspended,true', 'string', 'max:500'],
        ]);
        $suspend = (bool) $validated['suspended'];

        if ($suspend === $user->isSuspended()) {
            return back();
        }

        DB::transaction(function () use ($actor, $user, $suspend, $validated): void {
            $user->suspended_at = $suspend ? now() : null;
            $user->suspension_reason = $suspend ? trim((string) $validated['reason']) : null;
            $user->save();

            AdminAction::record($actor, $suspend ? 'suspended' : 'unsuspended', $user,
                $suspend ? ['reason' => $user->suspension_reason] : []);
        });

        return back()->with('success', $suspend
            ? "{$user->name} is suspended and has been signed out."
            : "{$user->name} can sign in again.");
    }

    private function actor(Request $request): User
    {
        $actor = $request->user();
        abort_unless($actor instanceof User && $actor->role === UserRole::Superadmin, 403);

        return $actor;
    }

    /** Nobody changes their own access or another superadmin's. */
    private function guardTarget(User $actor, User $target, bool $allowStaff): void
    {
        if ($target->is($actor) || $target->role === UserRole::Superadmin) {
            throw ValidationException::withMessages(['user' => 'You can’t change this account’s access here.']);
        }

        if (! $allowStaff && $target->isStaff()) {
            throw ValidationException::withMessages(['user' => 'Staff accounts can’t sell or broker. Change their role to Customer first.']);
        }
    }
}
