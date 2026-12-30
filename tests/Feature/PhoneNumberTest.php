<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Every account has one phone number, and no two accounts share one.
 */
class PhoneNumberTest extends TestCase
{
    use RefreshDatabase;

    private function withoutPhone(array $attributes = []): User
    {
        return User::factory()->create([...$attributes, 'mobile_number' => null]);
    }

    public function test_signing_up_needs_a_phone_number_that_no_other_account_has(): void
    {
        $form = ['name' => 'Amina', 'email' => 'amina@example.com', 'password' => 'password', 'password_confirmation' => 'password'];

        $this->post(route('register.store'), $form)->assertSessionHasErrors('phone');
        $this->post(route('register.store'), [...$form, 'phone' => '12345'])->assertSessionHasErrors('phone');

        User::factory()->create(['mobile_number' => '+256772123456']);
        // The same number, however it is typed, belongs to the first account.
        $this->post(route('register.store'), [...$form, 'phone' => '0772 123 456'])->assertSessionHasErrors('phone');
        $this->assertGuest();

        $this->post(route('register.store'), [...$form, 'phone' => '0701 234 567'])->assertSessionHasNoErrors();
        $this->assertSame('+256701234567', User::query()->where('email', 'amina@example.com')->value('mobile_number'));
    }

    public function test_an_account_without_a_number_is_asked_for_one_before_any_page(): void
    {
        $user = $this->withoutPhone();

        $this->actingAs($user)->get('/orders')->assertRedirect('/phone');
        $this->actingAs($user)->get('/phone')->assertOk();
        // Forms, background requests and signing out are not held up.
        $this->assertNotSame(url('/phone'), $this->actingAs($user)->getJson('/orders')->headers->get('Location'));
        $this->actingAs($user)->post('/logout')->assertRedirect();
    }

    public function test_the_number_is_saved_once_and_the_person_goes_back_to_where_they_were(): void
    {
        User::factory()->create(['mobile_number' => '+256772000111']);
        $user = $this->withoutPhone();

        $this->actingAs($user)->get('/orders')->assertRedirect('/phone');
        $this->actingAs($user)->post('/phone', ['phone' => 'abc'])->assertSessionHasErrors('phone');
        $this->actingAs($user)->post('/phone', ['phone' => '0772 000 111'])->assertSessionHasErrors('phone');
        $this->assertNull($user->refresh()->mobile_number);

        $this->actingAs($user)->post('/phone', ['phone' => '0755 123 456'])->assertRedirect('/orders');
        $this->assertSame('+256755123456', $user->refresh()->mobile_number);
        $this->actingAs($user)->get('/orders')->assertOk();

        // It is locked once set: changing it is for a superadmin.
        $this->actingAs($user)->post('/phone', ['phone' => '0755 999 999'])->assertForbidden();
        $this->assertSame('+256755123456', $user->refresh()->mobile_number);
    }

    public function test_only_a_superadmin_changes_a_number_that_is_set(): void
    {
        $admin = User::factory()->create(['role' => UserRole::Superadmin]);
        $person = User::factory()->create(['mobile_number' => '+256772000222']);
        User::factory()->create(['mobile_number' => '+256772000333']);
        $support = User::factory()->create(['role' => UserRole::Support]);

        $this->actingAs($support)->postJson("/admin/centre/users/{$person->id}/phone", ['reason' => 'Asked by phone', 'fields' => ['phone' => '0772 000 444']])->assertForbidden();
        $this->actingAs($admin)->postJson("/admin/centre/users/{$person->id}/phone", ['reason' => 'Asked by phone', 'fields' => ['phone' => '0772 000 333']])->assertStatus(422);
        $this->actingAs($admin)->postJson("/admin/centre/users/{$person->id}/phone", ['reason' => 'Asked by phone', 'fields' => ['phone' => '0772 000 444']])->assertOk();

        $this->assertSame('+256772000444', $person->refresh()->mobile_number);
        $this->assertTrue(AdminAction::query()->where('action', 'phone_changed')->where('target_user_id', $person->id)->exists());
    }
}
