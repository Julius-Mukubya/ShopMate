<?php

namespace Tests\Feature\Auth;

use App\Enums\UserRole;
use App\Models\AuthEvent;
use App\Models\User;
use App\Support\AdminCentre\Sections\UsersSection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Mockery;
use Tests\TestCase;

class AuthHardeningTest extends TestCase
{
    use RefreshDatabase;

    private function google(string $email, string $id = 'g-1'): void
    {
        $user = (new GoogleUser)->setRaw(['email_verified' => true])->map(['id' => $id, 'name' => 'G', 'email' => $email]);
        $provider = Mockery::mock(Provider::class);
        $provider->shouldReceive('user')->andReturn($user);
        Socialite::shouldReceive('driver')->with('google')->andReturn($provider);
    }

    public function test_a_forged_forwarded_address_does_not_get_round_the_login_limit(): void
    {
        User::factory()->create(['email' => 'v@example.com']);
        $codes = [];

        foreach (range(1, 12) as $i) {
            $codes[] = $this->withHeader('X-Forwarded-For', "10.0.0.$i")
                ->post('/login', ['email' => 'v@example.com', 'password' => 'bad'])->getStatusCode();
        }

        $this->assertContains(429, $codes);
    }

    public function test_the_forms_that_had_no_limit_now_have_one(): void
    {
        foreach (range(1, 10) as $ignored) {
            $this->post('/register', [])->assertStatus(302);
        }
        $this->post('/register', [])->assertStatus(429);

        foreach (range(1, 5) as $ignored) {
            $this->post('/forgot-password', ['email' => 'a@example.com']);
        }
        $this->post('/forgot-password', ['email' => 'a@example.com'])->assertStatus(429);
    }

    public function test_confirming_the_password_is_limited(): void
    {
        $this->actingAs(User::factory()->create());

        foreach (range(1, 6) as $ignored) {
            $this->post('/user/confirm-password', ['password' => 'wrong']);
        }

        $this->post('/user/confirm-password', ['password' => 'wrong'])->assertStatus(429);
    }

    public function test_a_password_changed_elsewhere_signs_this_browser_out(): void
    {
        $user = User::factory()->create(['email' => 'p@example.com', 'password' => Hash::make('old-pass-123')]);
        $this->post('/login', ['email' => 'p@example.com', 'password' => 'old-pass-123']);
        $this->assertAuthenticatedAs($user);
        // The browser's password fingerprint is stored on its first signed-in request.
        $this->get('/settings/addresses')->assertOk();

        $user->forceFill(['password' => Hash::make('new-pass-456')])->save();
        // A real request loads the account afresh; so does this one.
        auth()->forgetGuards();

        $this->get('/settings/addresses')->assertRedirect(route('login'));
    }

    public function test_changing_your_own_password_keeps_this_browser_signed_in(): void
    {
        $user = User::factory()->create(['email' => 'p@example.com', 'password' => Hash::make('old-pass-123')]);
        $this->post('/login', ['email' => 'p@example.com', 'password' => 'old-pass-123']);

        $this->put(route('user-password.update'), [
            'current_password' => 'old-pass-123',
            'password' => 'Brand-new-pass-456!',
            'password_confirmation' => 'Brand-new-pass-456!',
        ])->assertSessionHasNoErrors();

        $this->assertTrue(Hash::check('Brand-new-pass-456!', $user->fresh()->password));
        $this->get('/settings/addresses')->assertOk();
        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'password_changed']);
    }

    public function test_google_honours_the_keep_me_signed_in_choice(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $this->google('new@example.com');

        $response = $this->withSession(['google.remember' => false])->get('/auth/google/callback');
        $this->assertFalse(collect($response->headers->getCookies())->contains(fn ($c) => str_starts_with($c->getName(), 'remember_web_')));

        auth()->logout();
        $this->google('new@example.com');
        $response = $this->withSession(['google.remember' => true])->get('/auth/google/callback');
        $this->assertTrue(collect($response->headers->getCookies())->contains(fn ($c) => str_starts_with($c->getName(), 'remember_web_')));
    }

    public function test_a_google_account_can_confirm_in_place_of_a_password(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $user = User::factory()->create(['email' => 'g@example.com']);
        $user->forceFill(['google_id' => 'g-1'])->save();

        $this->google('g@example.com', 'g-1');
        $this->actingAs($user)->withSession(['google.confirm' => $user->id])->get('/auth/google/callback')
            ->assertRedirect(config('fortify.home'));
        $this->assertNotNull(session('auth.password_confirmed_at'));
        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'google_confirmed']);
    }

    public function test_the_google_confirmation_sends_the_person_to_google(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $user = User::factory()->create();
        $user->forceFill(['google_id' => 'g-1'])->save();
        $this->actingAs($user)->get('/auth/google/confirm')
            ->assertRedirectContains('accounts.google.com')
            ->assertRedirectContains('prompt=select_account');
        $this->assertSame($user->id, session('google.confirm'));
    }

    public function test_another_google_account_cannot_confirm(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $user = User::factory()->create(['email' => 'g@example.com']);
        $user->forceFill(['google_id' => 'g-1'])->save();
        $this->google('g@example.com', 'someone-else');

        $this->actingAs($user)->withSession(['google.confirm' => $user->id])->get('/auth/google/callback')
            ->assertRedirect(route('password.confirm'))->assertSessionHasErrors('password');
        $this->assertNull(session('auth.password_confirmed_at'));
    }

    public function test_an_account_without_google_cannot_start_the_google_confirmation(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);

        $this->actingAs(User::factory()->create())->get('/auth/google/confirm')->assertForbidden();
    }

    public function test_the_confirm_page_offers_google_only_to_google_accounts(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $plain = User::factory()->create();
        $linked = User::factory()->create();
        $linked->forceFill(['google_id' => 'g-1'])->save();

        $this->actingAs($plain)->get(route('password.confirm'))->assertInertia(fn ($p) => $p->where('canConfirmWithGoogle', false));
        $this->actingAs($linked)->get(route('password.confirm'))->assertInertia(fn ($p) => $p->where('canConfirmWithGoogle', true));
    }

    public function test_sign_ins_and_failures_are_recorded_without_secrets(): void
    {
        $user = User::factory()->create(['email' => 'rec@example.com', 'password' => Hash::make('right-pass-123')]);

        $this->post('/login', ['email' => 'rec@example.com', 'password' => 'wrong-pass-999']);
        $this->post('/login', ['email' => 'rec@example.com', 'password' => 'right-pass-123']);

        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'sign_in_failed']);
        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'signed_in', 'method' => 'password']);

        $dump = AuthEvent::query()->get()->toJson();
        $this->assertStringNotContainsString('rec@example.com', $dump);
        $this->assertStringNotContainsString('wrong-pass-999', $dump);
        $this->assertStringNotContainsString('right-pass-123', $dump);
    }

    public function test_a_google_sign_in_and_link_are_recorded(): void
    {
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $user = User::factory()->create(['email' => 'mine@example.com', 'password' => Hash::make('secret-pass-1')]);
        $this->google('mine@example.com');

        $this->get('/auth/google/callback');
        $this->post(route('auth.google.link.store'), ['password' => 'nope'])->assertSessionHasErrors('password');
        $this->post(route('auth.google.link.store'), ['password' => 'secret-pass-1']);

        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'google_link_failed']);
        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'google_linked']);
        $this->assertDatabaseHas('auth_events', ['user_id' => $user->id, 'event' => 'signed_in', 'method' => 'google']);
    }

    public function test_only_a_superadmin_sees_the_sign_in_activity_of_an_account(): void
    {
        $person = User::factory()->create();
        AuthEvent::query()->create(['user_id' => $person->id, 'event' => 'signed_in', 'method' => 'google', 'ip' => '1.2.3.4']);
        $section = app(UsersSection::class);

        $seen = $section->detail($person, User::factory()->create(['role' => UserRole::Superadmin]));
        $this->assertSame('Signed in', $seen['tables'][0]['rows'][0]['what']);

        $this->assertSame([], $section->detail($person, User::factory()->create(['role' => UserRole::Support]))['tables']);
    }

    public function test_old_events_are_pruned(): void
    {
        $old = AuthEvent::query()->create(['event' => 'signed_in']);
        $old->forceFill(['created_at' => now()->subDays(AuthEvent::KEEP_DAYS + 1)])->save();
        $new = AuthEvent::query()->create(['event' => 'signed_in']);

        Artisan::call('model:prune', ['--model' => [AuthEvent::class]]);

        $this->assertDatabaseMissing('auth_events', ['id' => $old->id]);
        $this->assertDatabaseHas('auth_events', ['id' => $new->id]);
    }

    public function test_staff_are_sent_to_set_up_two_factor_only_when_required(): void
    {
        $staff = User::factory()->create(['role' => UserRole::Superadmin]);
        $customer = User::factory()->create();

        $this->actingAs($staff)->get('/admin/dashboard')->assertOk();

        config(['auth.require_staff_two_factor' => true]);
        $this->actingAs($staff)->get('/admin/dashboard')->assertRedirect(route('security.edit'));
        $this->actingAs($staff)->get('/settings/security')->assertRedirect(route('password.confirm'));
        $this->actingAs($customer)->get('/settings/addresses')->assertOk();

        $staff->forceFill([
            'two_factor_secret' => encrypt('SECRET'), 'two_factor_recovery_codes' => encrypt(json_encode(['c'])),
            'two_factor_confirmed_at' => now(),
        ])->save();
        $this->actingAs($staff->fresh())->get('/admin/dashboard')->assertOk();
    }

    public function test_the_session_cookie_is_secure_in_production_by_default(): void
    {
        $config = (function (): array {
            $_ENV['APP_ENV'] = 'production';
            putenv('APP_ENV=production');
            putenv('SESSION_SECURE_COOKIE');
            unset($_ENV['SESSION_SECURE_COOKIE'], $_SERVER['SESSION_SECURE_COOKIE']);

            return require base_path('config/session.php');
        })();
        putenv('APP_ENV=testing');
        $_ENV['APP_ENV'] = 'testing';

        $this->assertTrue($config['secure']);
    }
}
