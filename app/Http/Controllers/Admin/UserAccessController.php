<?php

namespace App\Http\Controllers\Admin;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\User;
use App\Services\BusinessRoleService;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The superadmin turns selling back on after an approved supplier
 * application, turns selling or broker access off, changes staff roles and
 * suspends accounts. Business-role changes go through BusinessRoleService,
 * so they follow the same rules as everywhere else. Every change is written
 * to admin_actions.
 */
class UserAccessController extends Controller
{
    public function selling(Request $request, User $user, BusinessRoleService $roles): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: false);

        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];

        if ($enabled) {
            // Only gives selling back after an approved supplier application;
            // a new supplier always goes through Sell on Aire.
            $roles->restoreSelling($actor, $user);

            return back()->with('success', "{$user->name} can sell again.");
        }

        $roles->revokeSelling($actor, $user);

        return back()->with('success', "{$user->name} can no longer sell. Their products are hidden.");
    }

    public function broker(Request $request, User $user, BusinessRoleService $roles): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: false);

        $enabled = (bool) $request->validate(['enabled' => ['required', 'boolean']])['enabled'];

        if ($enabled) {
            throw ValidationException::withMessages(['broker' => BusinessAccess::adminBrokerGrantBlock($user)]);
        }

        $roles->revokeBroker($actor, $user);

        return back()->with('success', "{$user->name} can no longer broker. Their listings stop selling.");
    }

    public function role(Request $request, User $user, BusinessRoleService $roles): RedirectResponse
    {
        $actor = $this->actor($request);
        $this->guardTarget($actor, $user, allowStaff: true);

        $role = UserRole::from($request->validate([
            'role' => ['required', Rule::in(['customer', 'operations', 'support', 'finance'])],
        ])['role']);

        if ($role === $user->role) {
            return back();
        }

        $roles->changeStaffRole($actor, $user, $role);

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
