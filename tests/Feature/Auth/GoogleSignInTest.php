<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;
use Mockery;
use Tests\TestCase;

/** Google sign-in with Google itself mocked: no live call is ever made. */
class GoogleSignInTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
    }

    private function google(string $email = 'new@example.com', bool $verified = true, string $id = 'g-1'): void
    {
        $user = (new GoogleUser)->setRaw(['email_verified' => $verified])->map([
            'id' => $id, 'name' => 'Grace Google', 'email' => $email,
        ]);
        $provider = Mockery::mock(Provider::class);
        $provider->shouldReceive('user')->andReturn($user);
        Socialite::shouldReceive('driver')->with('google')->andReturn($provider);
    }

    public function test_the_start_routes_send_the_person_to_google(): void
    {
        Socialite::shouldReceive('driver->redirect')->andReturn(redirect('https://accounts.google.com/o/oauth2/auth'));
        $this->get('/auth/google')->assertRedirectContains('accounts.google.com');
    }

    public function test_a_new_person_becomes_an_ordinary_customer(): void
    {
        $this->google();

        $this->get('/auth/google/callback')->assertRedirect();

        $user = User::query()->where('email', 'new@example.com')->firstOrFail();
        $this->assertAuthenticatedAs($user);
        $this->assertSame(UserRole::Customer, $user->role);
        $this->assertSame('g-1', $user->google_id);
        $this->assertNotNull($user->email_verified_at);
    }

    public function test_a_connected_account_signs_in_and_keeps_its_role(): void
    {
        $seller = User::factory()->create(['email' => 'shop@example.com', 'role' => UserRole::Seller]);
        $seller->forceFill(['google_id' => 'g-9'])->save();
        $this->google('shop@example.com', true, 'g-9');

        $this->get('/auth/google/callback');

        $this->assertAuthenticatedAs($seller);
        $this->assertSame(UserRole::Seller, $seller->fresh()->role);
        $this->assertSame(1, User::query()->count());
    }

    public function test_an_existing_email_is_not_linked_until_the_password_is_confirmed(): void
    {
        $user = User::factory()->create(['email' => 'mine@example.com', 'password' => Hash::make('secret-pass-1')]);
        $this->google('mine@example.com');

        $this->get('/auth/google/callback')->assertRedirect(route('auth.google.link'));
        $this->assertGuest();
        $this->assertNull($user->fresh()->google_id);

        $this->get(route('auth.google.link'))->assertOk();

        $this->post(route('auth.google.link.store'), ['password' => 'wrong'])->assertSessionHasErrors('password');
        $this->assertGuest();
        $this->assertNull($user->fresh()->google_id);

        $this->post(route('auth.google.link.store'), ['password' => 'secret-pass-1'])->assertRedirect();
        $this->assertAuthenticatedAs($user);
        $this->assertSame('g-1', $user->fresh()->google_id);
    }

    public function test_the_link_step_is_locked_after_repeated_wrong_passwords(): void
    {
        User::factory()->create(['email' => 'mine@example.com', 'password' => Hash::make('secret-pass-1')]);
        $this->google('mine@example.com');
        $this->get('/auth/google/callback');

        foreach (range(1, 5) as $ignored) {
            $this->post(route('auth.google.link.store'), ['password' => 'wrong']);
        }

        $this->post(route('auth.google.link.store'), ['password' => 'secret-pass-1'])->assertSessionHasErrors('password');
        $this->assertGuest();
    }

    public function test_the_link_page_needs_a_pending_google_sign_in(): void
    {
        $this->get(route('auth.google.link'))->assertRedirect(route('login'));
    }

    public function test_an_email_google_has_not_verified_is_refused(): void
    {
        $this->google('new@example.com', false);

        $this->get('/auth/google/callback')->assertRedirect(route('login'));

        $this->assertGuest();
        $this->assertDatabaseMissing('users', ['email' => 'new@example.com']);
    }

    public function test_an_email_already_tied_to_another_google_account_is_refused(): void
    {
        User::factory()->create(['email' => 'mine@example.com'])->forceFill(['google_id' => 'other'])->save();
        $this->google('mine@example.com', true, 'g-2');

        $this->get('/auth/google/callback')->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_cancelling_on_google_returns_to_sign_in(): void
    {
        $this->get('/auth/google/callback?error=access_denied')
            ->assertRedirect(route('login'))
            ->assertSessionHas('status');

        $this->assertGuest();
    }

    public function test_an_invalid_state_or_failed_exchange_is_handled(): void
    {
        $provider = Mockery::mock(Provider::class);
        $provider->shouldReceive('user')->andThrow(new InvalidStateException);
        Socialite::shouldReceive('driver')->with('google')->andReturn($provider);

        $this->get('/auth/google/callback')->assertRedirect(route('login'))->assertSessionHas('status');
        $this->assertGuest();
    }

    public function test_a_suspended_account_cannot_sign_in_with_google(): void
    {
        $user = User::factory()->create(['email' => 'gone@example.com']);
        $user->forceFill(['google_id' => 'g-1', 'suspended_at' => now()])->save();
        $this->google('gone@example.com');

        $this->get('/auth/google/callback')->assertRedirect(route('login'));
        $this->assertGuest();
    }

    public function test_an_account_with_two_factor_still_gets_the_challenge(): void
    {
        $user = User::factory()->create(['email' => 'safe@example.com']);
        $user->forceFill([
            'google_id' => 'g-1',
            'two_factor_secret' => encrypt('SECRET'),
            'two_factor_recovery_codes' => encrypt(json_encode(['code'])),
            'two_factor_confirmed_at' => now(),
        ])->save();
        $this->google('safe@example.com');

        $this->get('/auth/google/callback')->assertRedirect(route('two-factor.login'));
        $this->assertGuest();
    }

    public function test_the_session_id_changes_on_sign_in(): void
    {
        $this->google();
        $this->startSession();
        $before = session()->getId();
        session()->put('cart.guest', ['line' => ['product_id' => 999, 'quantity' => 1]]);

        $this->get('/auth/google/callback');

        $this->assertAuthenticated();
        $this->assertNotSame($before, session()->getId());
    }

    public function test_google_is_off_until_configured(): void
    {
        config(['services.google.client_id' => null]);
        $this->get('/auth/google')->assertNotFound();
        $this->get('/auth/google/callback')->assertNotFound();
    }
}
