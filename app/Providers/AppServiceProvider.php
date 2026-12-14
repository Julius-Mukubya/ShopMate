<?php

namespace App\Providers;

use App\Models\User;
use App\Push\PushGateway;
use App\Push\WebPushGateway;
use App\Services\CartService;
use App\Services\CategoryService;
use App\Services\Sms\AfricasTalkingSmsSender;
use App\Services\Sms\LogSmsSender;
use App\Services\Sms\SmsSender;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(PushGateway::class, WebPushGateway::class);
        // Sign-in codes by SMS: config/sms.php picks how they are sent.
        $this->app->bind(SmsSender::class, fn (): SmsSender => match (config('sms.driver')) {
            'africastalking' => new AfricasTalkingSmsSender(
                (string) config('sms.africastalking.username'),
                (string) config('sms.africastalking.api_key'),
                config('sms.africastalking.from') ?: null,
            ),
            default => new LogSmsSender,
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        // The catalogue tree is managed in the database (Categories and Attributes).
        CategoryService::applyToConfig();
        Event::listen(Login::class, function (Login $event): void {
            if ($event->user instanceof User && request()->hasSession()) {
                app(CartService::class)->mergeGuest($event->user, request()->session());
            }
        });
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
