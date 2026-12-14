<?php

namespace App\Http\Controllers;

use App\Jobs\DeliverPush;
use App\Models\PushSubscription;
use App\Models\User;
use App\Push\PushGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** A person's own devices for background notices. Nobody can see or change another person's. */
class PushSubscriptionController extends Controller
{
    public function index(Request $request, PushGateway $gateway): JsonResponse
    {
        $user = $this->user($request);

        return response()->json([
            'configured' => $gateway->available(),
            'publicKey' => $gateway->available() ? (string) config('push.public_key') : null,
            'devices' => PushSubscription::query()->where('user_id', $user->id)->latest('id')->get()
                ->map(fn (PushSubscription $device): array => [
                    'id' => $device->id,
                    'label' => $device->device_label ?? 'A device',
                    'active' => $device->disabled_at === null,
                    'lastSuccessAt' => $device->last_success_at?->toIso8601String(),
                    'lastFailure' => $device->last_failure,
                    'addedAt' => $device->created_at?->toIso8601String(),
                ])->values()->all(),
        ]);
    }

    public function store(Request $request, PushGateway $gateway): JsonResponse
    {
        $user = $this->user($request);
        abort_unless($gateway->available(), 503, 'Background notifications are not set up on this server yet.');

        $data = $request->validate([
            'endpoint' => ['required', 'string', 'max:2000', 'url:https'],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
            'contentEncoding' => ['nullable', 'in:aes128gcm,aesgcm'],
        ]);

        $host = strtolower((string) parse_url($data['endpoint'], PHP_URL_HOST));
        $allowed = collect((array) config('push.allowed_hosts'))->contains(fn (string $suffix): bool => $host === $suffix || str_ends_with($host, '.'.$suffix));

        if (! $allowed) {
            throw ValidationException::withMessages(['endpoint' => 'This browser uses a push service Aire does not support.']);
        }

        // The same browser can be handed to another person: the subscription then belongs to whoever signed in last.
        $device = PushSubscription::query()->updateOrCreate(
            ['endpoint_hash' => PushSubscription::hash($data['endpoint'])],
            [
                'user_id' => $user->id,
                'endpoint' => $data['endpoint'],
                'public_key' => $data['keys']['p256dh'],
                'auth_token' => $data['keys']['auth'],
                'content_encoding' => $data['contentEncoding'] ?? 'aes128gcm',
                'device_label' => $this->label((string) $request->userAgent()),
                'failures' => 0,
                'last_failure' => null,
                'last_failure_at' => null,
                'disabled_at' => null,
            ],
        );

        $keep = PushSubscription::query()->where('user_id', $user->id)->latest('id')->limit((int) config('push.max_devices_per_user'))->pluck('id');
        PushSubscription::query()->where('user_id', $user->id)->whereNotIn('id', $keep)->delete();

        return response()->json(['id' => $device->id, 'active' => true], 201);
    }

    /** Whether the server still holds this browser's subscription, so Settings shows the truth. */
    public function check(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:2000']]);

        $active = PushSubscription::query()->active()
            ->where('user_id', $user->id)
            ->where('endpoint_hash', PushSubscription::hash($data['endpoint']))
            ->exists();

        return response()->json(['active' => $active]);
    }

    public function destroyByEndpoint(Request $request): JsonResponse
    {
        $user = $this->user($request);
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:2000']]);

        PushSubscription::query()->where('user_id', $user->id)->where('endpoint_hash', PushSubscription::hash($data['endpoint']))->delete();

        return response()->json(['active' => false]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $this->user($request);
        PushSubscription::query()->where('user_id', $user->id)->whereKey($id)->firstOrFail()->delete();

        return response()->json(['removed' => true]);
    }

    /** Sends a test notice to the person's own devices. */
    public function test(Request $request, PushGateway $gateway): JsonResponse
    {
        $user = $this->user($request);
        abort_unless($gateway->available(), 503, 'Background notifications are not set up on this server yet.');
        abort_unless(PushSubscription::query()->active()->where('user_id', $user->id)->exists(), 422, 'This account has no device that receives background notices.');

        DeliverPush::dispatch($user->id, (string) Str::uuid(), [
            'title' => 'Notifications are on',
            'body' => 'This is a test from Aire. You will see updates like this when the app is closed.',
            'url' => '/notifications/history',
            'tag' => 'aire-test',
            'topic' => 'test',
        ]);

        return response()->json(['sent' => true]);
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    private function label(string $agent): string
    {
        $browser = match (true) {
            str_contains($agent, 'Edg/') => 'Edge',
            str_contains($agent, 'OPR/') => 'Opera',
            str_contains($agent, 'Firefox/') => 'Firefox',
            str_contains($agent, 'Chrome/') => 'Chrome',
            str_contains($agent, 'Safari/') => 'Safari',
            default => 'Browser',
        };
        $system = match (true) {
            str_contains($agent, 'Android') => 'Android',
            str_contains($agent, 'iPhone'), str_contains($agent, 'iPad') => 'iOS',
            str_contains($agent, 'Windows') => 'Windows',
            str_contains($agent, 'Mac OS') => 'Mac',
            str_contains($agent, 'Linux') => 'Linux',
            default => 'a device',
        };

        return "{$browser} on {$system}";
    }
}
