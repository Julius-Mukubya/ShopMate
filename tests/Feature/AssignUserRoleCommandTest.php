<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssignUserRoleCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_role_can_be_assigned_to_an_existing_account_from_the_console(): void
    {
        $user = User::factory()->create();

        $this->artisan('shopmate:assign-role', [
            'email' => $user->email,
            'role' => UserRole::Operations->value,
        ])->assertSuccessful();

        $this->assertSame(UserRole::Operations, $user->fresh()->role);
    }

    public function test_invalid_roles_are_rejected(): void
    {
        $user = User::factory()->create();

        $this->artisan('shopmate:assign-role', [
            'email' => $user->email,
            'role' => 'root',
        ])->assertFailed();

        $this->assertSame(UserRole::Customer, $user->fresh()->role);
    }
}
