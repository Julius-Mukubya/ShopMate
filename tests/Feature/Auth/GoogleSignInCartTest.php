<?php

namespace Tests\Feature\Auth;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Contracts\Provider;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as GoogleUser;
use Mockery;
use Tests\TestCase;

/** A guest's cart lines must still be there after every way of signing in with Google. */
class GoogleSignInCartTest extends TestCase
{
    use RefreshDatabase;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google.client_id' => 'id', 'services.google.client_secret' => 'secret']);
        $seller = User::factory()->create(['role' => UserRole::Seller]);
        $p = $seller->products()->create(['name' => 'Pot', 'category' => 'electronics', 'price' => '30000.00', 'status' => ProductStatus::Approved]);
        $p->forceFill(['stock_quantity' => 10])->save();
        $this->product = $this->complete($p);
    }

    private function google(string $email, string $id = 'g-1'): void
    {
        $u = (new GoogleUser)->setRaw(['email_verified' => true])->map(['id' => $id, 'name' => 'G', 'email' => $email]);
        $provider = Mockery::mock(Provider::class);
        $provider->shouldReceive('user')->andReturn($u);
        Socialite::shouldReceive('driver')->with('google')->andReturn($provider);
    }

    private function guestAdds(): void
    {
        $this->post(route('cart.store'), ['product_id' => $this->product->id, 'quantity' => 3])->assertSessionHasNoErrors();
        $this->assertSame(0, CartItem::query()->count());
    }

    public function test_new_google_customer_keeps_the_guest_cart_lines(): void
    {
        $this->guestAdds();
        $this->google('new@example.com');
        $this->get('/auth/google/callback');
        $user = User::query()->where('email', 'new@example.com')->firstOrFail();
        $this->assertSame(3, (int) CartItem::query()->where('user_id', $user->id)->sum('quantity'));
    }

    public function test_returning_google_customer_keeps_the_guest_cart_lines(): void
    {
        $user = User::factory()->create(['email' => 'r@example.com']);
        $user->forceFill(['google_id' => 'g-1'])->save();
        $this->guestAdds();
        $this->google('r@example.com');
        $this->get('/auth/google/callback');
        $this->assertSame(3, (int) CartItem::query()->where('user_id', $user->id)->sum('quantity'));
    }

    public function test_linking_path_keeps_the_guest_cart_lines(): void
    {
        $user = User::factory()->create(['email' => 'l@example.com', 'password' => Hash::make('secret-pass-1')]);
        $this->guestAdds();
        $this->google('l@example.com');
        $this->get('/auth/google/callback');
        $this->post(route('auth.google.link.store'), ['password' => 'secret-pass-1']);
        $this->assertSame(3, (int) CartItem::query()->where('user_id', $user->id)->sum('quantity'));
    }

    public function test_two_factor_path_keeps_the_guest_cart_lines_after_challenge(): void
    {
        $user = User::factory()->create(['email' => 't@example.com']);
        $user->forceFill(['google_id' => 'g-1', 'two_factor_secret' => encrypt('SECRET'), 'two_factor_recovery_codes' => encrypt(json_encode(['rc-one-aaaa', 'rc-two-bbbb'])), 'two_factor_confirmed_at' => now()])->save();
        $this->guestAdds();
        $this->google('t@example.com');
        $this->get('/auth/google/callback')->assertRedirect(route('two-factor.login'));
        $this->post(route('two-factor.login.store'), ['recovery_code' => 'rc-one-aaaa']);
        $this->assertAuthenticatedAs($user);
        $this->assertSame(3, (int) CartItem::query()->where('user_id', $user->id)->sum('quantity'));
    }
}
