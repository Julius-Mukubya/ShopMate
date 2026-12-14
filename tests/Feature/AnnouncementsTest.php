<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\Announcement;
use App\Services\AnnouncementService;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** Announcements: who may write them, who sees them, when, and that each person is told once. */
class AnnouncementsTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    private function make(array $overrides = [], ?UserRole $by = UserRole::Operations): Announcement
    {
        $staff = $this->person($by ?? UserRole::Operations);

        return app(AnnouncementService::class)->save($staff, $overrides + [
            'title' => 'Holiday delivery times',
            'body' => 'Deliveries may take a day longer over the holiday.',
            'audiences' => ['customers', 'brokers'],
        ]);
    }

    private function publish(Announcement $announcement): void
    {
        app(AnnouncementService::class)->publish($announcement, $this->person(UserRole::Operations));
    }

    public function test_an_announcement_for_several_roles_reaches_exactly_those_roles(): void
    {
        $customer = $this->person();
        $broker = $this->person(UserRole::Broker);
        $supplier = $this->person(UserRole::Seller);
        $finance = $this->person(UserRole::Finance);
        $announcement = $this->make();

        $this->publish($announcement);

        $this->assertSame(1, $customer->notifications()->count());
        $this->assertSame(1, $broker->notifications()->count());
        $this->assertSame(0, $supplier->notifications()->count());
        $this->assertSame(0, $finance->notifications()->count());
        $this->assertSame(2, $announcement->fresh()->recipients_count);
    }

    public function test_a_person_is_told_once_even_if_the_job_runs_again(): void
    {
        $customer = $this->person();
        $announcement = $this->make(['audiences' => ['everyone']]);
        $this->publish($announcement);

        app(AnnouncementService::class)->fanOut($announcement->fresh());
        app(AnnouncementService::class)->fanOut($announcement->fresh());

        $this->assertSame(1, $customer->notifications()->count());
    }

    public function test_closed_and_suspended_accounts_are_not_told(): void
    {
        $closed = $this->person(UserRole::Customer, ['closed_at' => now()]);
        $suspended = $this->person(UserRole::Customer, ['suspended_at' => now()]);
        $this->publish($this->make(['audiences' => ['customers']]));

        $this->assertSame(0, $closed->notifications()->count());
        $this->assertSame(0, $suspended->notifications()->count());
    }

    public function test_the_announcement_centre_lists_only_what_is_live_for_the_persons_role(): void
    {
        $customer = $this->person();
        $supplier = $this->person(UserRole::Seller);
        $this->publish($this->make(['title' => 'For customers', 'audiences' => ['customers']]));
        $this->publish($this->make(['title' => 'For suppliers', 'audiences' => ['suppliers']]));
        $this->publish($this->make(['title' => 'For all', 'audiences' => ['everyone']]));
        $this->make(['title' => 'Only a draft', 'audiences' => ['everyone']]);

        $titles = fn ($user) => collect($this->actingAs($user)->get('/announcements')->assertOk()->viewData('page')['props']['items']['data'])->pluck('title')->sort()->values()->all();

        $this->assertSame(['For all', 'For customers'], $titles($customer));
        $this->assertSame(['For all', 'For suppliers'], $titles($supplier));
    }

    public function test_targeting_is_enforced_on_the_server_for_direct_links(): void
    {
        $customer = $this->person();
        $forSuppliers = $this->make(['audiences' => ['suppliers']]);
        $this->publish($forSuppliers);

        $this->get("/announcements/{$forSuppliers->id}")->assertRedirect();
        $this->actingAs($customer)->get("/announcements/{$forSuppliers->id}")->assertNotFound();
        $this->actingAs($this->person(UserRole::Seller))->get("/announcements/{$forSuppliers->id}")->assertOk();
    }

    public function test_unpublished_scheduled_expired_and_archived_announcements_are_never_shown(): void
    {
        $customer = $this->person();
        $draft = $this->make(['audiences' => ['customers']]);
        $scheduled = $this->make(['audiences' => ['customers'], 'starts_at' => now()->addDay()->toDateTimeString()]);
        app(AnnouncementService::class)->publish($scheduled, $this->person(UserRole::Operations));
        $expired = $this->make(['audiences' => ['customers'], 'starts_at' => now()->subDays(3)->toDateTimeString(), 'ends_at' => now()->subDay()->toDateTimeString()]);
        $this->publish($expired);
        $archived = $this->make(['audiences' => ['customers']]);
        $this->publish($archived);
        app(AnnouncementService::class)->archive($archived, $this->person(UserRole::Operations));

        $this->assertSame('scheduled', $scheduled->fresh()->status);
        foreach ([$draft, $scheduled, $expired, $archived] as $hidden) {
            $this->actingAs($customer)->get("/announcements/{$hidden->id}")->assertNotFound();
        }
        $this->assertSame([], $this->actingAs($customer)->get('/announcements')->viewData('page')['props']['items']['data']);
    }

    public function test_a_scheduled_announcement_is_released_and_sent_at_its_start_time(): void
    {
        $customer = $this->person();
        $announcement = $this->make(['audiences' => ['customers'], 'starts_at' => now()->addHour()->toDateTimeString()]);
        $this->publish($announcement);
        $this->assertSame(0, $customer->notifications()->count());

        $this->artisan('shopmate:release-announcements')->assertSuccessful();
        $this->assertSame(0, $customer->notifications()->count());

        $this->travel(2)->hours();
        $this->artisan('shopmate:release-announcements')->assertSuccessful();

        $this->assertSame('published', $announcement->fresh()->status);
        $this->assertSame(1, $customer->notifications()->count());
        $this->actingAs($customer)->get("/announcements/{$announcement->id}")->assertOk();
    }

    public function test_opening_an_announcement_marks_it_as_seen_and_clears_the_card(): void
    {
        $customer = $this->person();
        $announcement = $this->make(['audiences' => ['customers']]);
        $this->publish($announcement);

        $shared = fn () => $this->actingAs($customer)->get('/announcements')->viewData('page')['props']['announcements'];
        $this->assertSame(1, $shared()['unread']);
        $this->assertCount(1, $shared()['cards']);

        $this->actingAs($customer)->get("/announcements/{$announcement->id}")->assertOk();

        $this->assertSame(0, $shared()['unread']);
        $this->assertSame([], $shared()['cards']);
        // It stays in the announcement centre as viewed, for as long as it is live.
        $this->assertTrue($this->actingAs($customer)->get('/announcements')->viewData('page')['props']['items']['data'][0]['viewed']);
    }

    public function test_editing_and_archiving_and_restoring_keep_history_and_do_not_resend(): void
    {
        $customer = $this->person();
        $staff = $this->person(UserRole::Support);
        $service = app(AnnouncementService::class);
        $announcement = $this->make(['audiences' => ['customers']]);
        $this->publish($announcement);

        $service->save($staff, ['title' => 'Better title', 'body' => 'Better body', 'audiences' => ['customers', 'suppliers']], $announcement);
        $this->assertSame('Better title', $announcement->fresh()->title);
        $this->assertSame(['customers', 'suppliers'], $announcement->fresh()->groups());

        $service->archive($announcement->fresh(), $staff);
        $this->assertSame('archived', $announcement->fresh()->status);
        $service->restore($announcement->fresh(), $staff);
        $this->assertSame('published', $announcement->fresh()->status);
        $this->assertSame(1, $customer->notifications()->count());
        $this->assertDatabaseHas('admin_actions', ['action' => 'announcement_archived']);
    }

    public function test_only_staff_who_manage_announcements_can_write_publish_or_archive(): void
    {
        $this->expectException(HttpException::class);

        app(AnnouncementService::class)->save($this->person(UserRole::Customer), ['title' => 'x', 'body' => 'y', 'audiences' => ['everyone']]);
    }

    public function test_finance_and_customers_cannot_open_the_management_screen_or_create_through_it(): void
    {
        $payload = ['fields' => ['title' => 'T', 'body' => 'B', 'audiences' => 'customers']];

        $this->actingAs($this->person(UserRole::Customer))->postJson('/admin/centre/announcements', $payload)->assertForbidden();
        $this->actingAs($this->person(UserRole::Finance))->postJson('/admin/centre/announcements', $payload)->assertForbidden();
        $this->assertSame(0, Announcement::query()->count());
    }

    public function test_staff_create_edit_schedule_and_archive_through_the_admin_centre(): void
    {
        $staff = $this->person(UserRole::Operations);

        $this->actingAs($staff)->postJson('/admin/centre/announcements', ['fields' => [
            'title' => 'Welcome', 'body' => 'Hello everyone', 'audiences' => 'customers,brokers', 'starts_at' => '', 'ends_at' => '', 'link_url' => '/products', 'link_label' => 'Shop now',
        ]])->assertOk();

        $announcement = Announcement::query()->firstOrFail();
        $this->assertSame('draft', $announcement->status);
        $this->assertSame(['customers', 'brokers'], $announcement->audiences);
        $this->assertSame('/products', $announcement->link_url);

        $this->actingAs($staff)->postJson("/admin/centre/announcements/{$announcement->id}/edit", ['fields' => [
            'title' => 'Welcome again', 'body' => 'Hello', 'audiences' => 'customers', 'starts_at' => '', 'ends_at' => '2099-01-01T10:00', 'link_url' => '', 'link_label' => '',
        ]])->assertOk();
        $this->assertSame('Welcome again', $announcement->fresh()->title);
        $this->assertNull($announcement->fresh()->link_url);
        $this->assertNotNull($announcement->fresh()->ends_at);

        $this->actingAs($staff)->postJson("/admin/centre/announcements/{$announcement->id}/publish")->assertOk();
        $this->assertSame('published', $announcement->fresh()->status);
        $this->actingAs($staff)->postJson("/admin/centre/announcements/{$announcement->id}/archive")->assertOk();
        $this->assertSame('archived', $announcement->fresh()->status);
    }

    public function test_bad_input_is_refused(): void
    {
        $staff = $this->person(UserRole::Operations);
        $service = app(AnnouncementService::class);

        foreach ([
            ['title' => 'T', 'body' => 'B', 'audiences' => []],
            ['title' => 'T', 'body' => 'B', 'audiences' => ['martians']],
            ['title' => 'T', 'body' => 'B', 'audiences' => ['everyone'], 'link_url' => 'javascript:alert(1)'],
            ['title' => 'T', 'body' => 'B', 'audiences' => ['everyone'], 'link_url' => '//evil.example.com'],
            ['title' => 'T', 'body' => 'B', 'audiences' => ['everyone'], 'starts_at' => '2030-01-02 10:00:00', 'ends_at' => '2030-01-01 10:00:00'],
        ] as $input) {
            try {
                $service->save($staff, $input);
                $this->fail('This input should have been refused: '.json_encode($input));
            } catch (ValidationException) {
                $this->assertTrue(true);
            }
        }

        $this->assertSame(0, Announcement::query()->count());
    }

    public function test_announcements_written_before_groups_existed_keep_working(): void
    {
        $customer = $this->person();
        $id = DB::table('announcements')->insertGetId([
            'title' => 'Old one', 'body' => 'Written long ago', 'audience' => 'customers', 'status' => 'published',
            'published_at' => now()->subDay(), 'recipients_count' => 0, 'created_at' => now(), 'updated_at' => now(),
        ]);
        // The migration fills the list from the single audience; an older row without one still reads correctly.
        DB::table('announcements')->where('id', $id)->update(['audiences' => json_encode(['customers'])]);

        $this->assertTrue(Announcement::query()->visibleTo($customer)->whereKey($id)->exists());
        $this->assertFalse(Announcement::query()->visibleTo($this->person(UserRole::Seller))->whereKey($id)->exists());
    }

    /** @return array<string, list<UserRole>> */
    public static function audienceMatrix(): array
    {
        return [
            'customers' => ['customers', [UserRole::Customer]],
            'suppliers' => ['suppliers', [UserRole::Seller]],
            'brokers' => ['brokers', [UserRole::Broker]],
            'operations' => ['operations', [UserRole::Operations]],
            'support' => ['support', [UserRole::Support]],
            'finance' => ['finance', [UserRole::Finance]],
            'superadmin' => ['superadmin', [UserRole::Superadmin]],
            'everyone' => ['everyone', UserRole::cases()],
        ];
    }

    #[DataProvider('audienceMatrix')]
    public function test_every_audience_reaches_exactly_its_application_roles(string $audience, array $expected): void
    {
        $people = [];

        foreach (UserRole::cases() as $role) {
            $people[$role->value] = $this->person($role);
        }

        $announcement = $this->make(['audiences' => [$audience]]);
        $this->publish($announcement);

        foreach (UserRole::cases() as $role) {
            $should = in_array($role, $expected, true);
            $this->assertSame($should ? 1 : 0, $people[$role->value]->notifications()->where('data->kind', 'announcements')->count(), "{$audience} / {$role->value} notice");
            $this->assertSame($should, Announcement::query()->visibleTo($people[$role->value])->whereKey($announcement->id)->exists(), "{$audience} / {$role->value} visibility");
            $this->actingAs($people[$role->value])->get("/announcements/{$announcement->id}")->assertStatus($should ? 200 : 404);
        }
    }

    public function test_the_release_command_is_on_the_every_minute_schedule(): void
    {
        $events = collect(app(Schedule::class)->events());

        $this->assertTrue($events->contains(fn ($e) => str_contains((string) $e->command, 'shopmate:release-announcements') && $e->expression === '* * * * *' && $e->withoutOverlapping));
    }

    public function test_running_the_scheduler_again_and_again_never_repeats_a_release(): void
    {
        $customer = $this->person();
        $announcement = $this->make(['audiences' => ['customers'], 'starts_at' => now()->addMinute()->toDateTimeString()]);
        $this->publish($announcement);

        $this->travel(2)->minutes();

        foreach (range(1, 4) as $run) {
            $this->artisan('shopmate:release-announcements')->assertSuccessful();
        }

        $this->assertSame(1, $customer->notifications()->count());
        $this->assertSame(1, $announcement->fresh()->recipients_count);
    }

    public function test_an_announcement_that_has_expired_stops_being_a_card_but_its_history_stays(): void
    {
        $customer = $this->person();
        $announcement = $this->make(['audiences' => ['customers'], 'ends_at' => now()->addHour()->toDateTimeString()]);
        $this->publish($announcement);

        $shared = fn () => $this->actingAs($customer)->get('/announcements')->viewData('page')['props']['announcements'];
        $this->assertSame(1, $shared()['unread']);

        $this->travel(2)->hours();

        $this->assertSame(0, $shared()['unread']);
        $this->assertSame([], $shared()['cards']);
        $this->actingAs($customer)->get("/announcements/{$announcement->id}")->assertNotFound();
        $this->assertSame(1, $customer->notifications()->count(), 'The earlier notice stays in their history.');
        $this->assertNotNull(Announcement::query()->find($announcement->id), 'The announcement itself is kept.');
    }
}
