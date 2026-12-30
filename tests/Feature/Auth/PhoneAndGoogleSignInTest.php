<?php

namespace Tests\Feature\Auth;

use App\Models\PhoneCode;
use App\Models\User;
use App\Services\Sms\SmsSender;
use App\Support\UgandanPhone;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PhoneAndGoogleSignInTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<array{0: string, 1: string}> */
    private array $sent = [];

    protected function setUp(): void
    {
        parent::setUp();

        config(['sms.phone_sign_in' => true]);

        // Capture texts instead of sending them.
        $this->app->instance(SmsSender::class, new class($this->sent) implements SmsSender
        {
            /** @param list<array{0: string, 1: string}> $sent */
            public function __construct(private array &$sent) {}

            public function send(string $to, string $message): void
            {
                $this->sent[] = [$to, $message];
            }
        });
    }

    private function lastCode(): string
    {
        preg_match('/\b(\d{6})\b/', end($this->sent)[1], $match);

        return $match[1];
    }

    public function test_phone_sign_in_is_off_by_default(): void
    {
        config(['sms.phone_sign_in' => false]);

        $this->get('/login')->assertInertia(fn (Assert $page) => $page->where('phoneEnabled', false));
        $this->post('/auth/phone/code', ['phone' => '772123456', 'purpose' => 'login'])->assertNotFound();
        $this->assertSame([], $this->sent);
    }

    public function test_ugandan_numbers_are_normalised(): void
    {
        foreach (['0772 123 456', '772123456', '+256 772-123-456', '256772123456'] as $input) {
            $this->assertSame('+256772123456', UgandanPhone::normalize($input));
        }
        $this->assertNull(UgandanPhone::normalize('0412 345 678'));
        $this->assertNull(UgandanPhone::normalize('77212'));
    }

    public function test_sign_in_and_create_account_share_one_page(): void
    {
        $this->get('/login')->assertInertia(fn (Assert $page) => $page
            ->component('auth/access')
            ->where('mode', 'signin')
            ->where('googleEnabled', false)
            ->missing('photo'));

        $this->get('/signup')->assertInertia(fn (Assert $page) => $page
            ->component('auth/access')
            ->where('mode', 'signup'));
    }

    public function test_create_an_account_and_sign_in_with_a_phone_code(): void
    {
        $this->post('/auth/phone/code', ['phone' => '0772 123 456', 'purpose' => 'register'])->assertSessionHasNoErrors();
        $this->assertSame('+256772123456', $this->sent[0][0]);

        $this->post('/auth/phone/register', [
            'name' => 'Sarah Namuli', 'phone' => '772123456', 'password' => 'password', 'code' => $this->lastCode(),
        ])->assertRedirect();

        $user = User::query()->where('mobile_number', '+256772123456')->firstOrFail();
        $this->assertAuthenticatedAs($user);
        $this->assertNull($user->email);
        $this->assertNotNull($user->mobile_verified_at);

        auth()->logout();
        $this->travel(31)->seconds();
        $this->post('/auth/phone/code', ['phone' => '772123456', 'purpose' => 'login'])->assertSessionHasNoErrors();
        $this->post('/auth/phone/login', ['phone' => '772123456', 'code' => $this->lastCode()])->assertRedirect();
        $this->assertAuthenticatedAs($user);
    }

    public function test_codes_are_checked_and_limited(): void
    {
        User::factory()->create()->forceFill(['mobile_number' => '+256772123456'])->save();

        // Unknown numbers cannot sign in; known ones cannot register again.
        $this->post('/auth/phone/code', ['phone' => '700000000', 'purpose' => 'login'])->assertSessionHasErrors('phone');
        $this->post('/auth/phone/code', ['phone' => '772123456', 'purpose' => 'register'])->assertSessionHasErrors('phone');
        $this->post('/auth/phone/code', ['phone' => '12345', 'purpose' => 'login'])->assertSessionHasErrors('phone');

        $this->post('/auth/phone/code', ['phone' => '772123456', 'purpose' => 'login'])->assertSessionHasNoErrors();
        // A second code within 30 seconds is refused.
        $this->post('/auth/phone/code', ['phone' => '772123456', 'purpose' => 'login'])->assertSessionHasErrors('phone');

        $wrong = $this->lastCode() === '000000' ? '111111' : '000000';
        for ($i = 0; $i < 5; $i++) {
            $this->post('/auth/phone/login', ['phone' => '772123456', 'code' => $wrong])->assertSessionHasErrors('code');
        }
        // Too many wrong guesses: even the right code no longer works.
        $this->post('/auth/phone/login', ['phone' => '772123456', 'code' => $this->lastCode()])->assertSessionHasErrors('code');
        $this->assertGuest();

        // Codes run out after ten minutes.
        PhoneCode::query()->delete();
        $this->travel(31)->seconds();
        $this->post('/auth/phone/code', ['phone' => '772123456', 'purpose' => 'login']);
        $this->travel(11)->minutes();
        $this->post('/auth/phone/login', ['phone' => '772123456', 'code' => $this->lastCode()])->assertSessionHasErrors('code');
        $this->assertGuest();
    }

    public function test_email_sign_up_needs_no_password_confirmation(): void
    {
        $this->post(route('register.store'), [
            'name' => 'Test User', 'email' => 'test@example.com', 'phone' => '0772 123 456', 'password' => 'password',
        ])->assertSessionHasNoErrors();

        $this->assertAuthenticated();
    }

    public function test_google_sign_in_is_off_until_configured(): void
    {
        $this->get('/auth/google/redirect')->assertNotFound();

        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $this->get('/login')->assertInertia(fn (Assert $page) => $page->where('googleEnabled', true));
        $this->get('/auth/google/redirect')->assertRedirectContains('accounts.google.com');
    }
}
