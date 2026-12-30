<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\CaseAttachment;
use App\Models\SupportCase;
use App\Models\User;
use App\Services\SupportService;
use App\Support\BusinessAccess;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** Support tickets from submission to closure, the conversation, notes, ownership and notices. */
class SupportTicketsTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    private function open(User $user, array $extra = []): SupportCase
    {
        $this->actingAs($user)->post('/support-cases', $extra + [
            'category' => 'payments', 'subject' => 'Charged twice', 'message' => 'I was charged two times.',
        ])->assertSessionHasNoErrors();

        return SupportCase::query()->latest('id')->firstOrFail();
    }

    public function test_customers_suppliers_and_brokers_can_raise_a_ticket_with_a_category_and_a_reference(): void
    {
        foreach ([UserRole::Customer, UserRole::Seller, UserRole::Broker] as $role) {
            $case = $this->open($this->person($role));

            $this->assertSame('open', $case->status);
            $this->assertSame('payments', $case->category);
            $this->assertMatchesRegularExpression('/^TKT-[A-Z0-9]{4}-[A-Z0-9]{4}$/', (string) $case->reference);
            $this->assertNotNull($case->due_at);
        }
    }

    public function test_a_ticket_needs_a_known_category_a_subject_and_a_message(): void
    {
        $user = $this->person();

        $this->actingAs($user)->post('/support-cases', ['category' => 'astrology', 'subject' => 'x', 'message' => 'y'])->assertSessionHasErrors('category');
        $this->actingAs($user)->post('/support-cases', ['category' => 'orders', 'subject' => '', 'message' => ''])->assertSessionHasErrors(['subject', 'message']);
        $this->assertSame(0, SupportCase::query()->count());
    }

    public function test_a_ticket_can_only_be_about_an_order_the_person_is_part_of(): void
    {
        $buyer = $this->person();
        $product = $this->productFor();
        $mine = $this->orderFor($buyer, $product);
        $theirs = $this->orderFor($this->person(), $product);

        $this->actingAs($buyer)->post('/support-cases', ['category' => 'orders', 'subject' => 'Late', 'message' => 'Where is it?', 'order_id' => $theirs->id])
            ->assertSessionHasErrors('order_id');
        $this->actingAs($buyer)->post('/support-cases', ['category' => 'orders', 'subject' => 'Late', 'message' => 'Where is it?', 'order_id' => $mine->id])
            ->assertSessionHasNoErrors();
        // The supplier of an order can raise a ticket about it too.
        $this->actingAs($product->seller)->post('/support-cases', ['category' => 'delivery', 'subject' => 'Courier', 'message' => 'No pickup.', 'order_id' => $mine->id])
            ->assertSessionHasNoErrors();
        $this->assertSame(2, SupportCase::query()->count());
    }

    public function test_the_old_selling_request_is_still_refused(): void
    {
        $this->actingAs($this->person())->post('/support-cases', ['category' => 'other', 'subject' => BusinessAccess::SUPPLIER_REQUEST, 'message' => 'Let me sell'])
            ->assertSessionHasErrors('subject');
    }

    public function test_people_see_only_their_own_tickets_and_cannot_guess_anothers(): void
    {
        $alice = $this->person();
        $bob = $this->person();
        $aliceCase = $this->open($alice);

        $this->actingAs($bob)->get('/support')->assertOk();
        $this->assertSame([], $this->actingAs($bob)->get('/support')->viewData('page')['props']['tickets']['data']);
        $this->actingAs($bob)->get("/support/{$aliceCase->id}")->assertNotFound();
        $this->actingAs($bob)->post("/support-cases/{$aliceCase->id}/replies", ['body' => 'hi'])->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->get("/support/{$aliceCase->id}")->assertRedirect();
        $this->assertCount(1, $this->actingAs($alice)->get('/support')->viewData('page')['props']['tickets']['data']);
    }

    public function test_the_conversation_runs_both_ways_and_reopens_a_resolved_ticket(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        $support = app(SupportService::class);

        $support->reply($case, $agent, 'We are checking.');
        $case->refresh();
        $this->assertSame('investigating', $case->status);
        $this->assertNull($case->due_at);
        $this->assertNotNull($case->first_response_at);

        $support->update($case, $agent, 'resolved', $agent->id, null);
        $this->assertSame('resolved', $case->fresh()->status);
        $this->assertNotNull($case->fresh()->resolved_at);

        $this->actingAs($customer)->post("/support-cases/{$case->id}/replies", ['body' => 'Still happening.'])->assertSessionHasNoErrors();

        $case->refresh();
        $this->assertSame('open', $case->status);
        $this->assertNull($case->resolved_at);
        $this->assertNotNull($case->due_at);
        $this->assertSame(2, $case->replies()->count());
    }

    public function test_a_closed_ticket_takes_no_more_customer_replies_but_staff_can_still_note_it(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        app(SupportService::class)->update($case, $agent, 'closed', $agent->id, null);

        $this->actingAs($customer)->post("/support-cases/{$case->id}/replies", ['body' => 'One more thing'])->assertForbidden();
        $this->assertSame('closed', $case->fresh()->status);
        $this->assertNotNull($case->fresh()->closed_at);
        $this->assertFalse($this->actingAs($customer)->get("/support/{$case->id}")->viewData('page')['props']['ticket']['canReply']);

        app(SupportService::class)->reply($case->fresh(), $agent, 'Internal wrap-up', true);
        $this->assertSame(1, $case->replies()->count());
    }

    public function test_internal_notes_are_never_shown_to_the_customer_or_sent_to_them(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        $support = app(SupportService::class);

        $support->reply($case, $agent, 'SECRET: likely fraud ring', true);
        $support->reply($case->fresh(), $agent, 'We are looking into it.');

        $props = $this->actingAs($customer)->get("/support/{$case->id}")->viewData('page')['props']['ticket'];
        $this->assertCount(1, $props['conversation']);
        $this->assertStringNotContainsString('SECRET', json_encode($props));
        $this->assertSame(1, $customer->notifications()->count());
        $this->assertStringNotContainsString('SECRET', json_encode($customer->notifications()->get()->pluck('data')));
    }

    public function test_a_customer_cannot_write_an_internal_note_or_change_the_status(): void
    {
        $customer = $this->person();
        $case = $this->open($customer);

        try {
            app(SupportService::class)->reply($case, $customer, 'note', true);
            $this->fail('A customer must not be able to write an internal note.');
        } catch (HttpException $e) {
            $this->assertSame(403, $e->getStatusCode());
        }

        $this->actingAs($customer)->patch("/admin/support-cases/{$case->id}", ['status' => 'resolved'])->assertForbidden();
        $this->assertSame('open', $case->fresh()->status);
    }

    public function test_only_support_and_superadmin_work_on_tickets_not_other_staff(): void
    {
        $case = $this->open($this->person());

        foreach ([UserRole::Finance, UserRole::Operations] as $role) {
            $this->actingAs($this->person($role))->get("/support/{$case->id}")->assertNotFound();
            $this->actingAs($this->person($role))->patch("/admin/support-cases/{$case->id}", ['status' => 'resolved'])->assertForbidden();
        }

        $this->assertSame(200, $this->actingAs($this->person(UserRole::Support))->get("/support/{$case->id}")->status());
        $this->actingAs($this->person(UserRole::Superadmin))->patch("/admin/support-cases/{$case->id}", ['status' => 'resolved'])->assertSessionHasNoErrors();
        $this->assertSame('resolved', $case->fresh()->status);
    }

    public function test_the_right_people_are_told_at_each_step(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $other = $this->person(UserRole::Support);
        $support = app(SupportService::class);

        $case = $this->open($customer);
        $this->assertSame(1, $agent->notifications()->count(), 'Every support agent hears of a new, unassigned ticket.');
        $this->assertSame(1, $other->notifications()->count());
        $this->assertSame(0, $customer->notifications()->count());

        $support->update($case, $agent, 'investigating', $agent->id, null);
        $support->reply($case->fresh(), $agent, 'On it.');
        $this->assertSame(2, $customer->notifications()->count(), 'Status change and reply.');

        $before = $agent->notifications()->count();
        $this->actingAs($customer)->post("/support-cases/{$case->id}/replies", ['body' => 'Thanks'])->assertSessionHasNoErrors();
        $this->assertSame($before + 1, $agent->notifications()->count(), 'The assigned agent hears of the reply.');
        $this->assertSame(1, $other->notifications()->count(), 'Other agents are not told once the ticket has an owner.');

        $support->update($case->fresh(), $agent, 'resolved', $agent->id, null);
        $this->assertContains('Ticket '.$case->reference.': resolved', $customer->notifications()->get()->pluck('data.title')->all());
    }

    public function test_assigning_tells_the_new_owner_and_only_agents_can_own_tickets(): void
    {
        $customer = $this->person();
        $lead = $this->person(UserRole::Support);
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        $support = app(SupportService::class);

        $support->update($case, $lead, 'open', $agent->id, null);
        $this->assertSame($agent->id, $case->fresh()->assigned_to);
        $this->assertContains('Ticket '.$case->reference.' assigned to you', $agent->notifications()->get()->pluck('data.title')->all());

        $this->expectException(ValidationException::class);
        $support->update($case->fresh(), $lead, 'open', $this->person(UserRole::Finance)->id, null);
    }

    public function test_an_unchanged_update_changes_and_announces_nothing(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);

        app(SupportService::class)->update($case, $agent, 'open', null, null);

        $this->assertSame(0, $customer->notifications()->count());
    }

    public function test_overdue_tickets_are_identified_until_staff_answer(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        $this->assertFalse($case->isOverdue());

        $this->travel(25)->hours();
        $this->assertTrue($case->fresh()->isOverdue());

        $overdue = $this->actingAs($agent)->getJson('/admin/centre/support?status=overdue')->assertOk()->json('rows') ?? [];
        $this->assertCount(1, $overdue);

        app(SupportService::class)->reply($case->fresh(), $agent, 'Sorry for the wait.');
        $this->assertFalse($case->fresh()->isOverdue());
    }

    public function test_evidence_is_stored_privately_and_only_the_right_people_can_open_it(): void
    {
        Storage::fake('local');
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);

        $this->actingAs($customer)->post('/support-cases', [
            'category' => 'payments', 'subject' => 'Double charge', 'message' => 'See the receipt.',
            'attachments' => [UploadedFile::fake()->image('receipt.png'), UploadedFile::fake()->create('statement.pdf', 200, 'application/pdf')],
        ])->assertSessionHasNoErrors();

        $case = SupportCase::query()->firstOrFail();
        $this->assertSame(2, $case->attachments()->count());
        $file = $case->attachments()->first();
        Storage::disk('local')->assertExists($file->path);
        $this->assertStringNotContainsString('receipt', $file->path);

        // Shown in the page by default; downloaded only when asked.
        $this->assertStringStartsWith('inline', (string) $this->actingAs($customer)->get("/attachments/{$file->id}")->assertOk()->headers->get('Content-Disposition'));
        $this->assertStringStartsWith('attachment', (string) $this->actingAs($customer)->get("/attachments/{$file->id}?download=1")->assertOk()->headers->get('Content-Disposition'));
        $this->actingAs($agent)->get("/attachments/{$file->id}")->assertOk();
        $this->actingAs($this->person())->get("/attachments/{$file->id}")->assertNotFound();
        $this->actingAs($this->person(UserRole::Finance))->get("/attachments/{$file->id}")->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->get("/attachments/{$file->id}")->assertRedirect();
    }

    public function test_a_file_on_an_internal_note_is_hidden_from_the_customer(): void
    {
        Storage::fake('local');
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        $note = app(SupportService::class)->reply($case, $agent, 'Internal evidence', true, [UploadedFile::fake()->image('proof.png')]);
        $file = $note->attachments()->firstOrFail();

        $this->actingAs($customer)->get("/attachments/{$file->id}")->assertNotFound();
        $this->actingAs($agent)->get("/attachments/{$file->id}")->assertOk();
    }

    public function test_unsafe_files_and_too_many_files_are_refused(): void
    {
        Storage::fake('local');
        $user = $this->person();

        $this->actingAs($user)->post('/support-cases', [
            'category' => 'other', 'subject' => 'S', 'message' => 'M', 'attachments' => [UploadedFile::fake()->create('virus.exe', 10, 'application/x-msdownload')],
        ])->assertSessionHasErrors('attachments.0');
        $this->actingAs($user)->post('/support-cases', [
            'category' => 'other', 'subject' => 'S', 'message' => 'M', 'attachments' => [UploadedFile::fake()->create('big.pdf', 6000, 'application/pdf')],
        ])->assertSessionHasErrors('attachments.0');
        $this->actingAs($user)->post('/support-cases', [
            'category' => 'other', 'subject' => 'S', 'message' => 'M',
            'attachments' => array_map(fn ($i) => UploadedFile::fake()->image("p{$i}.png"), range(1, 5)),
        ])->assertSessionHasErrors('attachments');
        $this->assertSame(0, SupportCase::query()->count());
        $this->assertSame(0, CaseAttachment::query()->count());
    }

    public function test_the_staff_queue_filters_and_shows_the_whole_history_including_notes(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        app(SupportService::class)->reply($case, $agent, 'Note for staff', true);

        $detail = $this->actingAs($agent)->getJson("/admin/centre/support/{$case->id}")->assertOk()->json();

        $this->assertStringContainsString('Internal note', json_encode($detail));
        $this->actingAs($agent)->postJson("/admin/centre/support/{$case->id}/take")->assertOk();
        $this->assertSame($agent->id, $case->fresh()->assigned_to);
        $this->actingAs($agent)->postJson("/admin/centre/support/{$case->id}/status", ['fields' => ['status' => 'awaiting_customer']])->assertOk();
        $this->assertSame('awaiting_customer', $case->fresh()->status);
        $this->assertNull($case->fresh()->due_at);
    }

    public function test_every_status_change_is_recorded_notified_and_keeps_the_ticket_timestamps_right(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        $support = app(SupportService::class);
        $expected = ['investigating' => 'in progress', 'awaiting_customer' => 'awaiting your reply', 'resolved' => 'resolved', 'closed' => 'closed'];

        foreach ($expected as $status => $word) {
            $before = $customer->notifications()->count();
            $support->update($case->fresh(), $agent, $status, null, null);
            $case->refresh();

            $this->assertSame($status, $case->status);
            $this->assertSame($before + 1, $customer->notifications()->count(), "{$status} tells the customer once");
            $this->assertStringContainsString($word, strtolower($customer->notifications()->get()->pluck('data.title')->implode('|')));
            $this->assertSame(in_array($status, ['resolved', 'closed'], true), $case->resolved_at !== null);
            $this->assertSame($status === 'closed', $case->closed_at !== null);
            $status === 'investigating' ? $this->assertNotNull($case->due_at, 'Staff have not answered yet.') : $this->assertNull($case->due_at, 'A ticket not waiting for staff has no answer-due time.');
            $this->assertDatabaseHas('admin_actions', ['action' => 'support_case_updated']);
        }

        // Repeating the same status is not a change.
        $count = $customer->notifications()->count();
        $support->update($case->fresh(), $agent, 'closed', null, null);
        $this->assertSame($count, $customer->notifications()->count());
    }

    public function test_the_staff_screen_says_which_text_the_customer_sees_and_which_is_private(): void
    {
        $agent = $this->person(UserRole::Support);
        $case = $this->open($this->person());

        $actions = collect($this->actingAs($agent)->getJson("/admin/centre/support/{$case->id}")->assertOk()->json('actions'))->keyBy('id');

        $this->assertStringContainsString('customer sees', strtolower($actions['reply']['note']));
        $this->assertStringContainsString('cannot see', strtolower($actions['note']['note']));
    }

    public function test_a_customer_gets_no_staff_fields_in_the_ticket_page(): void
    {
        $customer = $this->person();
        $agent = $this->person(UserRole::Support);
        $case = $this->open($customer);
        app(SupportService::class)->update($case, $agent, 'investigating', $agent->id, 'Private routing note');

        $json = json_encode($this->actingAs($customer)->get("/support/{$case->id}")->viewData('page')['props']);

        $this->assertStringNotContainsString('Private routing note', $json);
        $this->assertStringNotContainsString($agent->email, $json);
        $this->assertStringNotContainsString('assigned_to', $json);
    }
}
