<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\ContentReport;
use App\Models\ModerationAction;
use App\Models\Order;
use App\Models\ProductReview;
use App\Seo\ProductSeo;
use App\Services\ModerationService;
use App\Services\ReviewService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\Concerns\MakesCommunicationRecords;
use Tests\TestCase;

/** Product reviews (eligibility, summary, moderation) and reported issues (platform and content reports). */
class ReviewsAndReportsTest extends TestCase
{
    use MakesCommunicationRecords;
    use RefreshDatabase;

    private function review($user, $product, int $rating, ?string $comment = null): ProductReview
    {
        return app(ReviewService::class)->submit($user, $product, $rating, $comment);
    }

    public function test_only_a_buyer_with_a_delivered_paid_or_cash_order_can_review(): void
    {
        $product = $this->productFor();
        $paid = $this->person();
        $cash = $this->person();
        $unpaid = $this->person();
        $undelivered = $this->person();
        $stranger = $this->person();
        $this->orderFor($paid, $product);
        $this->orderFor($cash, $product, OrderStatus::Delivered, PaymentStatus::Pending, Order::PAY_ON_DELIVERY);
        $this->orderFor($unpaid, $product, OrderStatus::Delivered, PaymentStatus::Pending);
        $this->orderFor($undelivered, $product, OrderStatus::Processing);

        $this->actingAs($paid)->post("/products/{$product->id}/reviews", ['rating' => 5, 'comment' => 'Lovely'])->assertSessionHasNoErrors();
        $this->actingAs($cash)->post("/products/{$product->id}/reviews", ['rating' => 4])->assertSessionHasNoErrors();

        foreach ([$unpaid, $undelivered, $stranger] as $person) {
            $this->actingAs($person)->post("/products/{$product->id}/reviews", ['rating' => 1])->assertSessionHasErrors('rating');
        }

        $this->assertSame(2, ProductReview::query()->count());
        $this->assertTrue(ProductReview::query()->get()->every(fn ($r) => $r->isVerified()));
    }

    public function test_ratings_are_validated_and_guests_cannot_review(): void
    {
        $product = $this->productFor();
        $buyer = $this->person();
        $this->orderFor($buyer, $product);

        foreach ([0, 6, 'abc'] as $bad) {
            $this->actingAs($buyer)->post("/products/{$product->id}/reviews", ['rating' => $bad])->assertSessionHasErrors('rating');
        }

        $this->app['auth']->forgetGuards();
        $this->post("/products/{$product->id}/reviews", ['rating' => 5])->assertRedirect();
        $this->assertSame(0, ProductReview::query()->count());
    }

    public function test_reviewing_twice_edits_the_same_review_and_the_seller_is_told_once(): void
    {
        $seller = $this->person(UserRole::Seller);
        $product = $this->productFor($seller);
        $buyer = $this->person();
        $this->orderFor($buyer, $product);

        $first = $this->review($buyer, $product, 2, 'Meh');
        $second = $this->review($buyer, $product, 5, 'Grew on me');

        $this->assertSame($first->id, $second->id);
        $this->assertSame(1, ProductReview::query()->count());
        $this->assertSame(5, $first->fresh()->rating);
        $this->assertSame(1, $seller->notifications()->count());
    }

    public function test_the_summary_counts_only_published_reviews_and_never_mixes_products(): void
    {
        $product = $this->productFor();
        $other = $this->productFor(null, 'Other');
        $admin = $this->person(UserRole::Operations);
        $ratings = [5, 5, 4, 1];
        $reviews = [];

        foreach ($ratings as $rating) {
            $buyer = $this->person();
            $this->orderFor($buyer, $product);
            $reviews[] = $this->review($buyer, $product, $rating);
        }

        $buyer = $this->person();
        $this->orderFor($buyer, $other);
        $this->review($buyer, $other, 1);

        $service = app(ReviewService::class);
        $this->assertSame(['count' => 4, 'average' => 3.8, 'distribution' => [5 => 2, 4 => 1, 3 => 0, 2 => 0, 1 => 1]], $service->summary($product));

        $service->hide($reviews[3], $admin, 'Abusive language');
        $this->assertSame(3, $service->summary($product)['count']);
        $this->assertSame(4.7, $service->summary($product)['average']);
        $this->assertSame(1, $service->summary($other)['count']);
        $this->assertSame(['count' => 0, 'average' => null, 'distribution' => [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0]], $service->summary($this->productFor(null, 'Empty')));
    }

    public function test_the_product_page_pages_sorts_and_filters_reviews_from_the_database(): void
    {
        $product = $this->productFor();

        foreach (range(1, 10) as $i) {
            $buyer = $this->person();
            $this->orderFor($buyer, $product);
            $this->review($buyer, $product, ($i % 5) + 1, "Review {$i}");
        }

        $props = fn (string $query = '') => $this->get(ProductSeo::path($product)."{$query}")->assertOk()->viewData('page')['props']['product'];

        $page1 = $props();
        $this->assertCount(8, $page1['reviews']);
        $this->assertTrue($page1['reviewPaging']['hasMore']);
        $this->assertSame(10, $page1['reviewSummary']['count']);
        $this->assertCount(2, $props('?reviews_page=2')['reviews']);
        $this->assertSame(5, $props('?reviews_sort=highest')['reviews'][0]['rating']);
        $this->assertSame(1, $props('?reviews_sort=lowest')['reviews'][0]['rating']);
        $this->assertSame([3, 3], array_column($props('?reviews_stars=3')['reviews'], 'rating'));
        $this->assertFalse($page1['canReview']);
    }

    public function test_the_page_tells_an_eligible_buyer_they_can_review_and_shows_their_own_review(): void
    {
        $product = $this->productFor();
        $buyer = $this->person();
        $this->orderFor($buyer, $product);

        $this->actingAs($buyer)->get(ProductSeo::path($product))->assertOk();
        $before = $this->actingAs($buyer)->get(ProductSeo::path($product))->viewData('page')['props']['product'];
        $this->assertTrue($before['canReview']);
        $this->assertNull($before['myReview']);

        $this->review($buyer, $product, 4, 'Good');
        $after = $this->actingAs($buyer)->get(ProductSeo::path($product))->viewData('page')['props']['product'];
        $this->assertSame(['rating' => 4, 'comment' => 'Good', 'status' => 'published'], $after['myReview']);
    }

    public function test_moderation_hides_restores_audits_and_tells_the_author_and_blocks_edits_while_hidden(): void
    {
        $product = $this->productFor();
        $buyer = $this->person();
        $admin = $this->person(UserRole::Operations);
        $this->orderFor($buyer, $product);
        $review = $this->review($buyer, $product, 1, 'Rude words');
        $service = app(ReviewService::class);

        $service->hide($review, $admin, 'Insults');
        $this->assertSame('hidden', $review->fresh()->status);
        $this->assertSame(1, ModerationAction::query()->where('subject_type', 'review')->where('action', 'hide')->where('actor_id', $admin->id)->count());
        $this->assertSame(1, AdminAction::query()->where('action', 'review_hidden')->count());
        $this->assertContains('Your review was hidden', $buyer->notifications()->get()->pluck('data.title')->all());

        try {
            $this->review($buyer, $product, 5, 'Edited');
            $this->fail('A hidden review must not be editable.');
        } catch (ValidationException) {
            $this->assertSame(1, $review->fresh()->rating);
        }

        $this->expectException(ValidationException::class);
        try {
            $service->hide($review->fresh(), $admin, 'again');
        } finally {
            $service->restore($review->fresh(), $admin, 'Appeal accepted');
            $this->assertSame('published', $review->fresh()->status);
            $this->assertSame(1, ModerationAction::query()->where('action', 'restore')->count());
        }
    }

    public function test_a_review_can_be_reported_and_ends_in_the_moderation_trail(): void
    {
        $product = $this->productFor();
        $buyer = $this->person();
        $reader = $this->person();
        $this->orderFor($buyer, $product);
        $review = $this->review($buyer, $product, 1, 'Spam link');

        $this->actingAs($reader)->post('/reports', ['subject_type' => 'review', 'subject_id' => $review->id, 'reason' => 'misleading'])->assertSessionHasNoErrors();
        $this->actingAs($reader)->post('/reports', ['subject_type' => 'review', 'subject_id' => $review->id, 'reason' => 'misleading'])->assertSessionHasErrors('subject');

        $report = ContentReport::query()->firstOrFail();
        $this->assertSame('open', $report->status);
        $this->assertSame('review', $report->subject_type);
        $this->assertStringStartsWith('ISS-', (string) $report->reference);
    }

    public function test_only_the_signed_in_person_can_file_a_platform_report_and_it_needs_real_details(): void
    {
        $reporter = $this->person();

        $this->actingAs($reporter)->post('/reports', ['subject_type' => 'platform', 'reason' => 'broken_page', 'details' => 'short'])->assertSessionHasErrors('details');
        $this->actingAs($reporter)->post('/reports', ['subject_type' => 'platform', 'reason' => 'nonsense', 'details' => 'The checkout page is blank.'])->assertSessionHasErrors('reason');
        $this->assertSame(0, ContentReport::query()->count());

        $this->actingAs($reporter)->post('/reports', [
            'subject_type' => 'platform', 'reason' => 'broken_page', 'details' => 'The checkout page is blank after I press pay.', 'page_url' => '/checkout',
        ])->assertSessionHasNoErrors();

        $report = ContentReport::query()->firstOrFail();
        $this->assertTrue($report->isPlatform());
        $this->assertSame($reporter->id, $report->reporter_id);
        $this->assertSame('/checkout', $report->page_url);
        $this->assertSame(1, $report->events()->where('kind', 'created')->count());
    }

    public function test_staff_are_told_of_a_new_issue_and_the_reporter_is_not(): void
    {
        $reporter = $this->person();
        $agent = $this->person(UserRole::Support);
        $ops = $this->person(UserRole::Operations);
        $finance = $this->person(UserRole::Finance);

        app(ModerationService::class)->report($reporter, 'platform', 0, 'technical', 'Error 500 on the orders page every time.');

        $this->assertSame(1, $agent->notifications()->count());
        $this->assertSame(1, $ops->notifications()->count());
        $this->assertSame(0, $finance->notifications()->count());
        $this->assertSame(0, $reporter->notifications()->count());
    }

    public function test_evidence_on_a_report_is_private_to_the_reporter_and_staff(): void
    {
        Storage::fake('local');
        $reporter = $this->person();

        $this->actingAs($reporter)->post('/reports', [
            'subject_type' => 'platform', 'reason' => 'wrong_info', 'details' => 'The price on the page is wrong.',
            'attachments' => [UploadedFile::fake()->image('shot.png')],
        ])->assertSessionHasNoErrors();

        $file = ContentReport::query()->firstOrFail()->attachments()->firstOrFail();
        $this->actingAs($reporter)->get("/attachments/{$file->id}")->assertOk();
        $this->actingAs($this->person(UserRole::Operations))->get("/attachments/{$file->id}")->assertOk();
        $this->actingAs($this->person())->get("/attachments/{$file->id}")->assertNotFound();
        $this->actingAs($this->person(UserRole::Finance))->get("/attachments/{$file->id}")->assertNotFound();
    }

    public function test_the_reporter_sees_their_own_reports_but_never_notes_or_assignments(): void
    {
        $reporter = $this->person();
        $stranger = $this->person();
        $agent = $this->person(UserRole::Support);
        $service = app(ModerationService::class);
        $report = $service->report($reporter, 'platform', 0, 'suspicious', 'Someone asked me to pay outside Aire.');

        $service->note($report, $agent, 'SECRET internal view: seller already flagged');
        $service->assign($report, $agent, $agent->id);
        $service->startReview($report->fresh(), $agent);
        $service->resolve($report->fresh(), $agent, 'actioned', 'The seller was removed.');

        $this->actingAs($stranger)->get("/reports/{$report->id}")->assertNotFound();
        $this->assertSame([], $this->actingAs($stranger)->get('/reports')->viewData('page')['props']['reports']['data']);

        $response = $this->actingAs($reporter)->get("/reports/{$report->id}")->assertOk();
        $json = json_encode($response->viewData('page')['props']);
        $this->assertStringNotContainsString('SECRET', $json);
        $this->assertStringContainsString('The seller was removed.', $json);
        $this->assertSame(2, $reporter->notifications()->count(), 'Review started, then resolved.');
    }

    public function test_only_staff_who_handle_reports_can_act_and_assignment_goes_to_staff_only(): void
    {
        $report = app(ModerationService::class)->report($this->person(), 'platform', 0, 'misuse', 'A shop is posting forbidden goods.');
        $service = app(ModerationService::class);

        foreach ([$this->person(), $this->person(UserRole::Finance), $this->person(UserRole::Seller)] as $outsider) {
            $this->actingAs($outsider)->postJson("/admin/centre/reported/{$report->id}/note", ['fields' => ['note' => 'x']])->assertForbidden();
        }

        $agent = $this->person(UserRole::Support);
        $this->expectException(ValidationException::class);
        try {
            $service->assign($report, $agent, $this->person(UserRole::Finance)->id);
        } finally {
            $this->assertNull($report->fresh()->assigned_to);
            $service->assign($report, $agent, $agent->id);
            $this->assertSame($agent->id, $report->fresh()->assigned_to);
        }
    }

    public function test_a_report_cannot_be_resolved_twice_and_is_audited(): void
    {
        $agent = $this->person(UserRole::Operations);
        $service = app(ModerationService::class);
        $report = $service->report($this->person(), 'platform', 0, 'other', 'Something else is wrong with my account page.');

        $service->resolve($report, $agent, 'dismissed', 'Could not reproduce.');
        $this->assertSame('dismissed', $report->fresh()->status);
        $this->assertSame(1, AdminAction::query()->where('action', 'report_resolved')->count());
        $this->assertSame(1, ModerationAction::query()->where('content_report_id', $report->id)->count());

        $this->expectException(ValidationException::class);
        $service->resolve($report->fresh(), $agent, 'actioned', 'Again');
    }

    public function test_the_report_screen_tells_staff_what_the_reporter_will_see(): void
    {
        $agent = $this->person(UserRole::Support);
        $report = app(ModerationService::class)->report($this->person(), 'platform', 0, 'technical', 'The orders page shows an error every time.');

        $json = $this->actingAs($agent)->getJson("/admin/centre/reported/{$report->id}")->assertOk()->json();
        $actions = collect($json['actions'])->keyBy('id');

        $this->assertStringContainsString('never sees', $actions['note']['note']);
        $this->assertStringContainsString('sent to the person who reported', $actions['dismiss']['note']);
        $this->assertStringContainsString('sent to the person who reported', $actions['actioned']['note']);
    }

    public function test_staff_actions_on_a_report_work_through_the_admin_centre_and_notify_the_reporter(): void
    {
        $reporter = $this->person();
        $agent = $this->person(UserRole::Support);
        $report = app(ModerationService::class)->report($reporter, 'platform', 0, 'wrong_info', 'The price shown on the product page is wrong.');

        $this->actingAs($agent)->postJson("/admin/centre/reported/{$report->id}/review")->assertOk();
        $this->actingAs($agent)->postJson("/admin/centre/reported/{$report->id}/note", ['fields' => ['body' => 'Checked with the seller']])->assertOk();
        $this->actingAs($agent)->postJson("/admin/centre/reported/{$report->id}/actioned", ['reason' => 'The price was corrected.'])->assertOk();

        $this->assertSame('actioned', $report->fresh()->status);
        foreach (['created', 'note', 'status', 'resolution'] as $kind) {
            $this->assertContains($kind, $report->events()->pluck('kind')->all());
        }
        $this->assertSame(2, $reporter->notifications()->count());
    }

    public function test_moderating_reviews_back_and_forth_keeps_the_summary_and_distribution_exact(): void
    {
        $product = $this->productFor();
        $admin = $this->person(UserRole::Operations);
        $service = app(ReviewService::class);
        $reviews = [];

        foreach ([5, 3, 1, 4] as $rating) {
            $buyer = $this->person();
            $this->orderFor($buyer, $product);
            $reviews[$rating] = $this->review($buyer, $product, $rating);
        }

        $service->hide($reviews[1], $admin, 'Abuse');
        $service->hide($reviews[5], $admin, 'Spam');
        $this->assertSame(['count' => 2, 'average' => 3.5, 'distribution' => [5 => 0, 4 => 1, 3 => 1, 2 => 0, 1 => 0]], $service->summary($product));

        $service->restore($reviews[5], $admin, 'Appeal accepted');
        $this->assertSame(['count' => 3, 'average' => 4.0, 'distribution' => [5 => 1, 4 => 1, 3 => 1, 2 => 0, 1 => 0]], $service->summary($product));
        $this->assertSame(3, $this->get(ProductSeo::path($product))->viewData('page')['props']['product']['reviewSummary']['count']);
        $this->assertSame(3, ModerationAction::query()->where('subject_type', 'review')->count());
    }

    public function test_a_cash_order_only_unlocks_reviewing_after_real_delivery(): void
    {
        $product = $this->productFor();
        $buyer = $this->person();
        $order = $this->orderFor($buyer, $product, OrderStatus::Processing, PaymentStatus::Pending, Order::PAY_ON_DELIVERY);

        foreach ([OrderStatus::Processing, OrderStatus::Shipped] as $status) {
            $order->update(['status' => $status]);
            $this->actingAs($buyer)->post("/products/{$product->id}/reviews", ['rating' => 5])->assertSessionHasErrors('rating');
        }

        $order->update(['status' => OrderStatus::Delivered]);
        $this->actingAs($buyer)->post("/products/{$product->id}/reviews", ['rating' => 5])->assertSessionHasNoErrors();
        $this->assertSame(1, ProductReview::query()->count());
    }

    public function test_a_cancelled_or_refunded_order_does_not_unlock_a_review(): void
    {
        $product = $this->productFor();
        $buyer = $this->person();
        $this->orderFor($buyer, $product, OrderStatus::Cancelled, PaymentStatus::Failed);

        $this->actingAs($buyer)->post("/products/{$product->id}/reviews", ['rating' => 5])->assertSessionHasErrors('rating');
    }
}
