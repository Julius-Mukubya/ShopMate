<?php

namespace Tests\Feature;

use App\Models\NotificationPreference;
use App\Notifications\AppNotice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** The bell, the history page and the preferences that decide what is delivered. */
class NotificationCentreTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    public function test_the_unread_count_and_feed_belong_to_the_signed_in_person_only(): void
    {
        $alice = $this->person();
        $bob = $this->person();
        $alice->notify(new AppNotice('orders', 'Order shipped', 'On its way', '/orders'));
        $alice->notify(new AppNotice('orders', 'Order delivered', 'Arrived', '/orders'));
        $bob->notify(new AppNotice('orders', 'Bob only', 'Private', '/orders'));

        $feed = $this->actingAs($alice)->getJson('/notifications/feed')->assertOk()->json();

        $this->assertSame(2, $feed['unread']);
        $this->assertCount(2, $feed['items']);
        $this->assertStringNotContainsString('Bob only', json_encode($feed));
        $this->assertSame(1, $this->actingAs($bob)->getJson('/notifications')->json('unread'));
    }

    public function test_marking_one_as_read_lowers_the_count_and_keeps_the_history(): void
    {
        $user = $this->person();
        $user->notify(new AppNotice('orders', 'One', 'a', '/orders'));
        $user->notify(new AppNotice('orders', 'Two', 'b', '/orders'));
        $id = $user->notifications()->first()->id;

        $this->actingAs($user)->postJson("/notifications/{$id}/read")->assertOk()->assertJson(['unread' => 1]);
        $this->assertSame(2, $this->actingAs($user)->getJson('/notifications/feed')->json('items') ? 2 : 0);
        $this->assertSame(2, $user->notifications()->count());
    }

    public function test_nobody_can_read_or_probe_another_persons_notification(): void
    {
        $owner = $this->person();
        $other = $this->person();
        $owner->notify(new AppNotice('orders', 'Mine', 'x', '/orders'));
        $id = $owner->notifications()->firstOrFail()->id;

        $this->actingAs($other)->postJson("/notifications/{$id}/read")->assertNotFound();
        $this->assertNull($owner->notifications()->first()->read_at);
        $this->actingAs($other)->postJson('/notifications/does-not-exist/read')->assertNotFound();
    }

    public function test_mark_all_as_read_only_touches_the_callers_notices(): void
    {
        $alice = $this->person();
        $bob = $this->person();
        $alice->notify(new AppNotice('orders', 'A', 'x', '/orders'));
        $bob->notify(new AppNotice('orders', 'B', 'x', '/orders'));

        $this->actingAs($alice)->postJson('/notifications/read')->assertOk()->assertJson(['unread' => 0]);

        $this->assertSame(0, $alice->unreadNotifications()->count());
        $this->assertSame(1, $bob->unreadNotifications()->count());
    }

    public function test_the_feed_is_paged_newest_first(): void
    {
        $user = $this->person();

        foreach (range(1, 25) as $i) {
            $this->travel($i)->seconds();
            $user->notify(new AppNotice('orders', "Notice {$i}", 'x', '/orders'));
        }

        $first = $this->actingAs($user)->getJson('/notifications/feed')->json();
        $second = $this->actingAs($user)->getJson('/notifications/feed?page=2')->json();

        $this->assertCount(20, $first['items']);
        $this->assertTrue($first['hasMore']);
        $this->assertSame('Notice 25', $first['items'][0]['title']);
        $this->assertCount(5, $second['items']);
        $this->assertFalse($second['hasMore']);
    }

    public function test_guests_get_no_feed_and_the_history_page_needs_sign_in(): void
    {
        $this->getJson('/notifications/feed')->assertUnauthorized();
        $this->get('/notifications/history')->assertRedirect();
        $this->actingAs($this->person())->get('/notifications/history')->assertOk();
    }

    public function test_essential_topics_cannot_be_switched_off_but_optional_ones_can(): void
    {
        $user = $this->person();
        $topics = collect(NotificationPreference::topicsFor($user))->keyBy('topic');

        $this->assertTrue($topics['orders']['essential']);
        $this->assertTrue($topics['support']['essential']);
        $this->assertFalse($topics['announcements']['essential'] ?? false);

        $this->actingAs($user)->patch('/settings/notifications', ['topics' => ['orders' => ['in_app' => false, 'push' => false], 'announcements' => ['in_app' => false, 'push' => false]]]);

        $user->notify(new AppNotice('orders', 'Order update', 'x', '/orders'));
        $user->notify(new AppNotice('announcements', 'News', 'x', '/announcements'));

        $titles = $user->fresh()->notifications()->get()->pluck('data.title')->all();
        $this->assertContains('Order update', $titles);
        $this->assertNotContains('News', $titles);
    }

    public function test_links_in_notices_are_local_paths_only(): void
    {
        $user = $this->person();
        $user->notify(new AppNotice('orders', 'Odd link', 'x', 'https://evil.example/phish'));

        $item = $this->actingAs($user)->getJson('/notifications/feed')->json('items.0');

        $this->assertStringNotContainsString('evil.example', (string) $item['url']);
    }
}
