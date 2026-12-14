<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Jobs\DeliverPush;
use App\Models\NotificationPreference;
use App\Models\PushSubscription;
use App\Notifications\AppNotice;
use App\Push\PushGateway;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** Background push: subscriptions, delivery, retries, preferences and what a device is allowed to receive. */
class PushNotificationsTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    private function payload(string $endpoint = 'https://fcm.googleapis.com/fcm/send/abc'): array
    {
        return ['endpoint' => $endpoint, 'keys' => ['p256dh' => 'BPubKey', 'auth' => 'AuthSecret'], 'contentEncoding' => 'aes128gcm'];
    }

    public function test_a_signed_in_person_saves_a_device_and_it_is_stored_encrypted_against_them(): void
    {
        $this->fakePush();
        $user = $this->person();

        $this->actingAs($user)->postJson('/push/subscriptions', $this->payload())->assertCreated();

        $device = PushSubscription::query()->firstOrFail();
        $this->assertSame($user->id, $device->user_id);
        $this->assertSame('https://fcm.googleapis.com/fcm/send/abc', $device->endpoint);
        // The endpoint and keys are encrypted in the database, not stored as plain text.
        $this->assertStringNotContainsString('fcm.googleapis.com', (string) \DB::table('push_subscriptions')->value('endpoint'));
        $this->assertStringNotContainsString('AuthSecret', (string) \DB::table('push_subscriptions')->value('auth_token'));
    }

    public function test_a_visitor_cannot_save_or_read_devices(): void
    {
        $this->fakePush();

        $this->postJson('/push/subscriptions', $this->payload())->assertUnauthorized();
        $this->getJson('/push/subscriptions')->assertUnauthorized();
    }

    public function test_the_same_browser_saved_twice_is_one_device_and_each_person_can_have_several(): void
    {
        $this->fakePush();
        $user = $this->person();

        $this->actingAs($user)->postJson('/push/subscriptions', $this->payload())->assertCreated();
        $this->actingAs($user)->postJson('/push/subscriptions', $this->payload())->assertCreated();
        $this->actingAs($user)->postJson('/push/subscriptions', $this->payload('https://updates.push.services.mozilla.com/wpush/v2/xyz'))->assertCreated();

        $this->assertSame(2, PushSubscription::query()->where('user_id', $user->id)->count());
    }

    public function test_a_browser_handed_to_another_person_belongs_to_whoever_signed_in_last(): void
    {
        $this->fakePush();
        $first = $this->person();
        $second = $this->person();

        $this->actingAs($first)->postJson('/push/subscriptions', $this->payload())->assertCreated();
        $this->actingAs($second)->postJson('/push/subscriptions', $this->payload())->assertCreated();

        $this->assertSame([$second->id], PushSubscription::query()->pluck('user_id')->all());
    }

    public function test_only_known_push_services_are_accepted(): void
    {
        $this->fakePush();

        $this->actingAs($this->person())->postJson('/push/subscriptions', $this->payload('https://evil.example.com/steal'))
            ->assertUnprocessable()->assertJsonValidationErrors('endpoint');
        $this->actingAs($this->person())->postJson('/push/subscriptions', $this->payload('http://fcm.googleapis.com/insecure'))
            ->assertUnprocessable();
        $this->assertSame(0, PushSubscription::query()->count());
    }

    public function test_saving_is_refused_clearly_when_the_server_has_no_keys(): void
    {
        config(['push.public_key' => null, 'push.private_key' => null]);

        $this->actingAs($this->person())->postJson('/push/subscriptions', $this->payload())->assertStatus(503);
        $this->actingAs($this->person())->getJson('/push/subscriptions')->assertOk()->assertJson(['configured' => false, 'publicKey' => null]);
    }

    public function test_settings_state_comes_from_the_server_not_from_permission_alone(): void
    {
        $this->fakePush();
        $user = $this->person();
        $device = $this->subscribe($user);

        $endpoint = $device->endpoint;
        $this->actingAs($user)->postJson('/push/subscriptions/check', ['endpoint' => $endpoint])->assertJson(['active' => true]);

        $device->update(['disabled_at' => now()]);
        $this->actingAs($user)->postJson('/push/subscriptions/check', ['endpoint' => $endpoint])->assertJson(['active' => false]);

        // Someone else's check of the same endpoint never says it is theirs.
        $this->actingAs($this->person())->postJson('/push/subscriptions/check', ['endpoint' => $endpoint])->assertJson(['active' => false]);
    }

    public function test_a_person_turns_off_their_own_device_and_cannot_touch_anyone_elses(): void
    {
        $this->fakePush();
        $user = $this->person();
        $other = $this->person();
        $mine = $this->subscribe($user);
        $theirs = $this->subscribe($other);

        $this->actingAs($user)->deleteJson("/push/subscriptions/{$theirs->id}")->assertNotFound();
        $this->actingAs($user)->deleteJson('/push/subscriptions', ['endpoint' => $theirs->endpoint])->assertOk();
        $this->assertTrue(PushSubscription::query()->whereKey($theirs->id)->exists());

        $this->actingAs($user)->deleteJson('/push/subscriptions', ['endpoint' => $mine->endpoint])->assertOk()->assertJson(['active' => false]);
        $this->assertFalse(PushSubscription::query()->whereKey($mine->id)->exists());
    }

    public function test_the_device_list_shows_only_the_signed_in_persons_devices_without_secrets(): void
    {
        $this->fakePush();
        $user = $this->person();
        $this->subscribe($user);
        $this->subscribe($this->person());

        $response = $this->actingAs($user)->getJson('/push/subscriptions')->assertOk();

        $this->assertCount(1, $response->json('devices'));
        $this->assertStringNotContainsString('fcm.googleapis.com', $response->getContent());
        $this->assertStringNotContainsString('auth', json_encode($response->json('devices')));
    }

    public function test_a_notice_is_stored_in_the_app_and_pushed_to_every_device(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person();
        $this->subscribe($user, 'phone');
        $this->subscribe($user, 'laptop');

        $user->notify(new AppNotice('requests', 'You have a new offer', 'A new offer arrived for “Sofa”.', '/requests/7'));

        $this->assertSame(1, $user->notifications()->count());
        $this->assertCount(2, $gateway->sent);
        $this->assertSame('You have a new offer', $gateway->sent[0]['payload']['title']);
        $this->assertSame('/requests/7', $gateway->sent[0]['payload']['url']);
        $this->assertSame($user->notifications()->first()->id, $gateway->sent[0]['payload']['tag']);
    }

    public function test_a_failing_push_service_never_stops_the_in_app_notice(): void
    {
        $this->fakePush('throw');
        $user = $this->person();
        $this->subscribe($user);

        $user->notify(new AppNotice('requests', 'Hello', 'World', '/requests'));

        $this->assertSame(1, $user->notifications()->count());
    }

    public function test_a_device_the_push_service_reports_gone_is_removed(): void
    {
        $this->fakePush('gone');
        $user = $this->person();
        $this->subscribe($user);

        $user->notify(new AppNotice('requests', 'Hello', 'World', '/requests'));

        $this->assertSame(0, PushSubscription::query()->count());
        $this->assertSame(1, $user->notifications()->count());
    }

    public function test_a_device_that_keeps_failing_is_paused_after_the_limit_and_the_failure_is_recorded(): void
    {
        $this->fakePush('failed');
        config(['push.max_failures' => 2]);
        $user = $this->person();
        $device = $this->subscribe($user);

        $job = new DeliverPush($user->id, 'notice-1', ['title' => 'T', 'body' => 'B', 'url' => '/', 'tag' => 't', 'topic' => 'requests']);

        foreach ([1, 2] as $attempt) {
            try {
                $job->handle(app(PushGateway::class));
            } catch (\RuntimeException) {
                // A retry was asked for.
            }
        }

        $device->refresh();
        $this->assertSame(2, $device->failures);
        $this->assertNotNull($device->disabled_at);
        $this->assertStringContainsString('500', (string) $device->last_failure);
    }

    public function test_a_failed_try_asks_for_a_retry_and_only_the_last_try_counts_against_the_device(): void
    {
        $this->fakePush('failed');
        $user = $this->person();
        $device = $this->subscribe($user);
        $payload = ['title' => 'T', 'body' => 'B', 'url' => '/', 'tag' => 't', 'topic' => 'requests'];

        foreach ([1, 2, 3] as $attempt) {
            $job = new DeliverPush($user->id, 'notice-retry', $payload);
            $queued = \Mockery::mock(Job::class);
            $queued->shouldReceive('attempts')->andReturn($attempt);
            $job->setJob($queued);
            $asked = false;

            try {
                $job->handle(app(PushGateway::class));
            } catch (\RuntimeException) {
                $asked = true;
            }

            $this->assertSame($attempt < 3, $asked, "Attempt {$attempt}: a retry is asked for until the last try.");
            $this->assertSame($attempt < 3 ? 0 : 1, $device->fresh()->failures);
        }

        $this->assertNotNull($device->fresh()->last_failure);
    }

    public function test_a_retried_job_does_not_send_a_second_copy_to_a_device_that_already_received_it(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person();
        $this->subscribe($user);
        $job = new DeliverPush($user->id, 'notice-2', ['title' => 'T', 'body' => 'B', 'url' => '/', 'tag' => 't', 'topic' => 'requests']);

        $job->handle($gateway);
        $job->handle($gateway);

        $this->assertCount(1, $gateway->sent);
    }

    public function test_choosing_no_device_notices_for_a_topic_stops_the_push_but_keeps_the_bell(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person();
        $this->subscribe($user);
        NotificationPreference::query()->create(['user_id' => $user->id, 'topic' => 'requests', 'in_app' => true, 'push' => false]);

        $user->notify(new AppNotice('requests', 'Hello', 'World', '/requests'));

        $this->assertSame(1, $user->notifications()->count());
        $this->assertSame([], $gateway->sent);
    }

    public function test_notices_about_orders_payments_and_support_cannot_be_switched_off_in_the_app(): void
    {
        $user = $this->person();
        NotificationPreference::query()->create(['user_id' => $user->id, 'topic' => 'orders', 'in_app' => false, 'push' => true]);
        NotificationPreference::query()->create(['user_id' => $user->id, 'topic' => 'announcements', 'in_app' => false, 'push' => true]);

        $user->notify(new AppNotice('orders', 'Order shipped', 'On its way', '/orders'));
        $user->notify(new AppNotice('announcements', 'News', 'Something', '/announcements'));

        $this->assertSame(['Order shipped'], $user->notifications()->get()->pluck('data.title')->all());

        $this->actingAs($user)->patch('/settings/notifications', ['topics' => ['orders' => ['in_app' => false, 'push' => false]]])->assertSessionHasNoErrors();
        $this->assertTrue((bool) NotificationPreference::query()->where('user_id', $user->id)->where('topic', 'orders')->value('in_app'));
        $this->assertFalse((bool) NotificationPreference::query()->where('user_id', $user->id)->where('topic', 'orders')->value('push'));
    }

    public function test_a_person_with_no_device_gets_only_the_in_app_notice_and_no_job_is_queued(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person();

        $user->notify(new AppNotice('requests', 'Hello', 'World', '/requests'));

        $this->assertSame(1, $user->notifications()->count());
        $this->assertSame([], $gateway->sent);
    }

    public function test_a_paused_device_receives_nothing(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person();
        $this->subscribe($user)->update(['disabled_at' => now()]);

        $user->notify(new AppNotice('requests', 'Hello', 'World', '/requests'));

        $this->assertSame([], $gateway->sent);
    }

    public function test_what_reaches_a_locked_screen_hides_private_text_and_only_links_to_this_site(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person();
        $this->subscribe($user);

        $user->notify(new AppNotice('payments', 'Your refund was sent', 'We returned UGX 50000 for order SM-1.', '/orders'));
        $user->notify(new AppNotice('requests', 'Offer', 'Open', 'https://evil.example.com/phish'));

        $this->assertSame('You have a new update. Open Aire to read it.', $gateway->sent[0]['payload']['body']);
        $this->assertStringNotContainsString('50000', json_encode($gateway->sent[0]['payload']));
        $this->assertSame('/notifications/history', $gateway->sent[1]['payload']['url']);
        $this->assertSame(['title', 'body', 'url', 'tag', 'topic'], array_keys($gateway->sent[0]['payload']));
    }

    public function test_a_test_notice_goes_only_to_the_signed_in_persons_own_devices(): void
    {
        $gateway = $this->fakePush();
        $user = $this->person(UserRole::Seller);
        $this->subscribe($user);
        $this->subscribe($this->person());

        $this->actingAs($user)->postJson('/push/test')->assertOk();

        $this->assertCount(1, $gateway->sent);
        $this->actingAs($this->person())->postJson('/push/test')->assertStatus(422);
    }
}
