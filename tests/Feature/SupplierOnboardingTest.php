<?php

namespace Tests\Feature;

use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\SellerProfile;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationDocument;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\BusinessAccess;
use App\Support\SupplierDocuments;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SupplierOnboardingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
    }

    /** @return array<string, mixed> */
    private function business(array $over = []): array
    {
        return [
            'shop_name' => 'Kampala Crafts',
            'business_phone' => '0772 123 456',
            'category' => array_key_first(config('catalog.categories')),
            'operation_type' => 'online',
            ...$over,
        ];
    }

    /** @return array<string, mixed> */
    private function identity(array $over = []): array
    {
        return [
            'legal_name' => 'Amina Nakato',
            'date_of_birth' => '1990-04-12',
            'nationality' => 'Ugandan',
            'relationship' => 'owner',
            'id_type' => 'national_id',
            'id_number' => 'CM90012345678A',
            'is_registered' => false,
            ...$over,
        ];
    }

    private function photo(string $name = 'id.jpg'): UploadedFile
    {
        return UploadedFile::fake()->image($name, 800, 600);
    }

    private function upload(User $user, string $type, ?UploadedFile $file = null)
    {
        return $this->actingAs($user)->post(route('sell.documents.store'), ['type' => $type, 'file' => $file ?? $this->photo()]);
    }

    /** A complete application, ready to send, for an online, unregistered trader. */
    private function readyApplication(?User $user = null): SupplierApplication
    {
        $user ??= User::factory()->create();
        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business())->assertSessionHasNoErrors();
        $this->post(route('sell.application.step', 2), ['district' => 'Wakiso', 'town' => 'Entebbe'])->assertSessionHasNoErrors();
        $this->post(route('sell.application.step', 3), $this->identity())->assertSessionHasNoErrors();

        foreach (['id_front', 'id_back', 'stock_photo'] as $type) {
            $this->upload($user, $type)->assertSessionHasNoErrors();
        }

        return SupplierApplication::query()->where('user_id', $user->id)->firstOrFail();
    }

    private function admin(UserRole $role = UserRole::Superadmin): User
    {
        return User::factory()->create(['role' => $role]);
    }

    public function test_sell_on_aire_asks_signed_out_visitors_to_sign_in_and_returns_them(): void
    {
        $this->get(route('sell'))->assertRedirect(route('login'));

        $user = User::factory()->create();
        $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
            ->assertRedirect(route('sell'));
    }

    public function test_sell_on_aire_opens_the_application_directly_with_what_the_account_knows(): void
    {
        $user = User::factory()->create(['name' => 'Amina Nakato']);

        $this->actingAs($user)->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->component('supplier/onboarding')
            ->where('application', null)
            ->where('blocked', null)
            ->where('account.name', 'Amina Nakato')
            ->where('account.email', $user->email));
        $this->assertDatabaseCount('supplier_applications', 0);
    }

    public function test_steps_are_saved_and_resumed(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business())->assertSessionHasNoErrors();

        $application = SupplierApplication::query()->firstOrFail();
        $this->assertSame(SupplierApplicationStatus::Draft, $application->status);
        $this->assertMatchesRegularExpression('/^SUP-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/', $application->reference);
        $this->assertSame('+256772123456', $application->business_phone);
        $this->assertSame(2, $application->current_step);

        $this->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->where('application.reference', $application->reference)
            ->where('application.currentStep', 2)
            ->where('application.shopName', 'Kampala Crafts')
            ->where('application.editable', true));
    }

    public function test_each_step_checks_its_own_answers(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business(['business_phone' => '12345']))
            ->assertSessionHasErrors('business_phone');
        $this->post(route('sell.application.step', 1), $this->business(['operation_type' => 'stall']))
            ->assertSessionHasErrors('operation_type');

        // A shop or warehouse needs a street and an address; an online shop does not.
        // The map pin is optional, but never half given.
        $this->post(route('sell.application.step', 1), $this->business(['operation_type' => 'physical_shop']));
        $this->post(route('sell.application.step', 2), ['district' => 'Kampala', 'town' => 'Nakasero'])
            ->assertSessionHasErrors(['street', 'address']);
        $this->post(route('sell.application.step', 2), [
            'district' => 'Kampala', 'town' => 'Nakasero', 'street' => 'Kampala Road', 'address' => 'Plot 4', 'latitude' => 0.3476,
        ])->assertSessionHasErrors('longitude');
        $this->post(route('sell.application.step', 2), [
            'district' => 'Kampala', 'town' => 'Nakasero', 'street' => 'Kampala Road', 'address' => 'Plot 4', 'latitude' => 51.5, 'longitude' => -0.12,
        ])->assertSessionHasErrors(['latitude', 'longitude']);
        // A location typed in words, with no GPS and no pin, is enough.
        $this->post(route('sell.application.step', 2), [
            'district' => 'Kampala', 'town' => 'Nakasero', 'street' => 'Kampala Road', 'address' => 'Plot 4, opposite the post office',
        ])->assertSessionHasNoErrors();
        $this->post(route('sell.application.step', 2), [
            'district' => 'Kampala', 'town' => 'Nakasero', 'street' => 'Kampala Road', 'address' => 'Plot 4',
            'latitude' => 0.3476, 'longitude' => 32.5825,
        ])->assertSessionHasNoErrors();

        $this->post(route('sell.application.step', 3), $this->identity(['date_of_birth' => now()->subYears(16)->toDateString()]))
            ->assertSessionHasErrors('date_of_birth');
        $this->post(route('sell.application.step', 3), $this->identity(['is_registered' => true]))
            ->assertSessionHasErrors(['registered_name', 'registration_number']);
        $this->post(route('sell.application.step', 3), $this->identity(['is_registered' => true, 'registered_name' => 'Crafts Ltd', 'registration_number' => '80020001234567', 'tin' => '1000123456']))
            ->assertSessionHasNoErrors();
    }

    public function test_papers_go_to_private_storage_and_are_cleaned(): void
    {
        $application = $this->readyApplication($user = User::factory()->create());

        $document = $application->documents()->where('type', 'id_front')->firstOrFail();
        Storage::disk('local')->assertExists($document->path);
        Storage::disk('public')->assertMissing($document->path);
        $this->assertSame('image/jpeg', $document->mime);
        $this->assertStringNotContainsString('id.jpg', $document->path);

        $this->upload($user, 'licence', UploadedFile::fake()->createWithContent('malware.jpg', '<?php echo 1;'))
            ->assertSessionHasErrors('file');
        $this->upload($user, 'licence', UploadedFile::fake()->createWithContent('fake.pdf', 'not a pdf'))
            ->assertSessionHasErrors('file');
        $this->upload($user, 'licence', UploadedFile::fake()->createWithContent('permit.pdf', "%PDF-1.4\n%%EOF"))
            ->assertSessionHasNoErrors();
        $this->upload($user, 'id_front')->assertSessionHasErrors('file'); // one only: remove it first
        $this->upload($user, 'nonsense')->assertSessionHasErrors('file');
    }

    public function test_only_the_owner_and_authorised_admins_can_open_a_paper(): void
    {
        $application = $this->readyApplication();
        $document = $application->documents()->firstOrFail();
        $other = User::factory()->create();

        $this->actingAs($application->user)->get(route('sell.documents.show', $document))->assertOk();
        $this->actingAs($other)->get(route('sell.documents.show', $document))->assertNotFound();
        $this->actingAs($other)->get(route('admin.supplier-applications.documents.show', [$application, $document]))->assertForbidden();
        $this->actingAs($this->admin(UserRole::Support))->get(route('admin.supplier-applications.documents.show', [$application, $document]))->assertForbidden();

        $reviewer = $this->admin(UserRole::Operations);
        $this->actingAs($reviewer)->get(route('admin.supplier-applications.documents.show', [$application, $document]))
            ->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->get(route('admin.supplier-applications.documents.show', [$application, $document]));
        // Looking is written down, once per person per ten minutes.
        $this->assertSame(1, $application->events()->where('type', 'document_viewed')->where('actor_id', $reviewer->id)->count());
    }

    public function test_an_application_cannot_be_sent_until_it_is_complete_and_the_terms_are_accepted(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business());

        $this->post(route('sell.application.submit'), ['terms' => true])->assertSessionHasErrors('application');

        $application = $this->readyApplication(User::factory()->create());
        $this->actingAs($application->user)->post(route('sell.application.submit'))->assertSessionHasErrors('terms');
        $this->post(route('sell.application.submit'), ['terms' => true])->assertSessionHasNoErrors();

        $application->refresh();
        $this->assertSame(SupplierApplicationStatus::Submitted, $application->status);
        $this->assertNotNull($application->terms_accepted_at);
        $this->assertSame(SupplierApplication::TERMS_VERSION, $application->terms_version);
        $this->assertSame('submitted', $application->events()->reorder('id', 'desc')->first()->type);
        $this->assertSame(1, $application->user->notifications()->count());

        // Sent applications are with the team: no more changes.
        $this->post(route('sell.application.step', 1), $this->business(['shop_name' => 'Changed']))->assertSessionHasErrors('application');
        $this->assertSame('Kampala Crafts', $application->fresh()->shop_name);
    }

    public function test_required_papers_follow_the_business_and_the_super_admins_choices(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business(['operation_type' => 'physical_shop']));
        $this->post(route('sell.application.step', 2), ['district' => 'K', 'town' => 'T', 'street' => 'S', 'address' => 'A', 'latitude' => 0.3, 'longitude' => 32.5]);
        $this->post(route('sell.application.step', 3), $this->identity(['is_registered' => true, 'registered_name' => 'X Ltd', 'registration_number' => '123']));
        $application = SupplierApplication::query()->firstOrFail();

        $labels = SupplierDocuments::missing($application);
        $this->assertContains('Registration certificate', $labels);
        $this->assertContains('Photos of your premises', $labels);
        $this->assertNotContains('TIN certificate', $labels); // optional by default

        // A passport has no back; an unregistered trader is not asked for company papers.
        $application->update(['id_type' => 'passport', 'is_registered' => false, 'operation_type' => 'online']);
        $labels = SupplierDocuments::missing($application->fresh());
        $this->assertNotContains('ID, back', $labels);
        $this->assertNotContains('Registration certificate', $labels);
        $this->assertNotContains('Photos of your premises', $labels);
        $this->assertContains('Passport photo page', $labels);

        $this->actingAs($this->admin())->patch(route('admin.settings.documents.update'), ['documents' => ['stock_photo' => 'off', 'id_front' => 'optional']])
            ->assertSessionHasNoErrors();
        $labels = SupplierDocuments::missing($application->fresh());
        $this->assertNotContains('Photos of your stock', $labels);
        $this->assertNotContains('Passport photo page', $labels);

        $this->actingAs($this->admin(UserRole::Operations))->patch(route('admin.settings.documents.update'), ['documents' => ['stock_photo' => 'required']])->assertForbidden();
    }

    public function test_approval_gives_supplier_access_and_keeps_shopping_and_everything_else_separate(): void
    {
        $application = $this->readyApplication($user = User::factory()->create());
        $this->post(route('sell.application.submit'), ['terms' => true]);
        $admin = $this->admin();

        $this->actingAs($admin)->post(route('admin.supplier-applications.approve', $application), ['note' => 'Looks good.'])
            ->assertSessionHasNoErrors();

        $user->refresh();
        $application->refresh();
        $this->assertSame(UserRole::Seller, $user->role);
        $this->assertTrue($user->canSell());
        $this->assertSame(SupplierApplicationStatus::Approved, $application->status);
        $this->assertSame($admin->id, $application->decided_by);

        $profile = SellerProfile::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame('Kampala Crafts', $profile->business_name);
        $this->assertFalse($profile->is_verified); // the badge is a separate decision

        $this->assertSame(2, $user->notifications()->count());
        $this->assertSame('approved', $application->events()->reorder('id', 'desc')->first()->type);

        $this->actingAs($user)->get(route('sell'))->assertRedirect(route('seller.dashboard'));
        // An approved supplier no longer shops: "My orders" is the shop's own orders, and ordering is closed.
        $this->get(route('orders.index'))->assertRedirect(route('seller.dashboard', ['view' => 'orders']));
        $this->get(route('wishlist.index'))->assertOk();
        $this->assertFalse($user->fresh()->canPlaceOrders());

        // Decided once.
        $this->actingAs($admin)->post(route('admin.supplier-applications.reject', $application), ['note' => 'Changed my mind'])
            ->assertSessionHasErrors('application');
    }

    public function test_approval_is_refused_when_the_account_is_a_broker(): void
    {
        $application = $this->readyApplication($user = User::factory()->create());
        $this->post(route('sell.application.submit'), ['terms' => true]);
        $user->forceFill(['role' => UserRole::Broker])->save();

        $this->actingAs($this->admin())->post(route('admin.supplier-applications.approve', $application))
            ->assertSessionHasErrors('application');

        $this->assertSame(UserRole::Broker, $user->fresh()->role);
        $this->assertSame(SupplierApplicationStatus::Submitted, $application->fresh()->status);
    }

    public function test_changes_can_be_requested_and_the_applicant_resubmits(): void
    {
        $application = $this->readyApplication($user = User::factory()->create());
        $this->post(route('sell.application.submit'), ['terms' => true]);
        $admin = $this->admin(UserRole::Operations);

        $this->actingAs($admin)->post(route('admin.supplier-applications.request-changes', $application), ['note' => ''])
            ->assertSessionHasErrors('note');
        $this->post(route('admin.supplier-applications.request-changes', $application), ['note' => 'The ID photo is blurred.'])
            ->assertSessionHasNoErrors();

        $this->actingAs($user)->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->where('application.status', 'changes_requested')
            ->where('application.editable', true)
            ->where('application.reviewNote', 'The ID photo is blurred.')
            ->where('application.timeline.1.note', 'The ID photo is blurred.'));
        $this->assertContains('More information needed', $user->notifications->pluck('data.title')->all());

        $this->post(route('sell.application.step', 1), $this->business(['shop_name' => 'Kampala Crafts Ltd']))->assertSessionHasNoErrors();
        $this->post(route('sell.application.submit'), ['terms' => true])->assertSessionHasNoErrors();
        $this->assertSame('resubmitted', $application->events()->reorder('id', 'desc')->first()->type);
        $this->assertSame(SupplierApplicationStatus::Submitted, $application->fresh()->status);
    }

    public function test_a_rejection_needs_a_reason_and_the_applicant_can_start_again(): void
    {
        $application = $this->readyApplication($user = User::factory()->create());
        $this->post(route('sell.application.submit'), ['terms' => true]);

        $this->actingAs($this->admin())->post(route('admin.supplier-applications.reject', $application), ['note' => ''])
            ->assertSessionHasErrors('note');
        $this->post(route('admin.supplier-applications.reject', $application), ['note' => 'Documents do not match.'])
            ->assertSessionHasNoErrors();

        $this->assertSame(UserRole::Customer, $user->fresh()->role);
        $this->actingAs($user)->post(route('sell.application.submit'), ['terms' => true])->assertForbidden();

        $this->post(route('sell.application.restart'))->assertSessionHasNoErrors();
        $this->assertSame(2, SupplierApplication::query()->where('user_id', $user->id)->count());
        $this->assertSame(SupplierApplicationStatus::Rejected, $application->fresh()->status); // the old one is kept
        $fresh = SupplierApplication::query()->where('user_id', $user->id)->latest('id')->first();
        $this->assertSame(SupplierApplicationStatus::Draft, $fresh->status);
        $this->assertNotSame($application->reference, $fresh->reference);
    }

    public function test_only_reviewers_can_see_applications(): void
    {
        $application = $this->readyApplication($user = User::factory()->create());
        $this->post(route('sell.application.submit'), ['terms' => true]);

        $this->actingAs($user)->get(route('admin.supplier-applications.show', $application))->assertForbidden();
        $this->actingAs($this->admin(UserRole::Finance))->get(route('admin.supplier-applications.show', $application))->assertForbidden();

        $this->actingAs($this->admin(UserRole::Operations))->get(route('admin.supplier-applications.show', $application))
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/supplier-application')
                ->where('application.reference', $application->reference)
                ->where('application.canDecide', true)
                ->where('application.applicant.email', $user->email));

        $this->actingAs($this->admin())->get(route('admin.dashboard', ['section' => 'suppliers']))->assertInertia(fn (Assert $page) => $page
            ->where('supplierApplications.0.reference', $application->reference)
            ->has('verificationDocuments', count(SupplierDocuments::TYPES)));
    }

    public function test_suppliers_and_brokers_are_sent_to_their_own_workspace_and_staff_are_turned_away(): void
    {
        $this->actingAs(User::factory()->create(['role' => UserRole::Seller]))->get(route('sell'))->assertRedirect(route('seller.dashboard'));
        $this->actingAs(User::factory()->create(['role' => UserRole::Broker]))->get(route('sell'))->assertRedirect(route('broker.dashboard'));

        $this->actingAs($this->admin(UserRole::Support))->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->whereNot('blocked', null));
        $this->post(route('sell.application.step', 1), $this->business())->assertSessionHasErrors('application');
        $this->assertDatabaseCount('supplier_applications', 0);
    }

    public function test_an_application_and_a_broker_request_cannot_both_be_open(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business());

        $this->post(route('support-cases.store'), ['subject' => BusinessAccess::BROKER_REQUEST, 'message' => 'x', 'priority' => 'normal'])
            ->assertSessionHasErrors('subject');

        $broker = User::factory()->create();
        $this->actingAs($broker)->post(route('support-cases.store'), ['subject' => BusinessAccess::BROKER_REQUEST, 'message' => 'x', 'priority' => 'normal'])
            ->assertSessionHasNoErrors();
        $this->post(route('sell.application.step', 1), $this->business())->assertSessionHasErrors('application');
    }

    public function test_an_older_support_request_is_shown_not_lost(): void
    {
        $user = User::factory()->create();
        $case = SupportCase::create(['user_id' => $user->id, 'subject' => 'Seller access request', 'message' => 'Shop name: Old Shop', 'priority' => 'normal', 'status' => 'investigating']);

        $this->actingAs($user)->get(route('sell'))->assertInertia(fn (Assert $page) => $page
            ->where('legacyRequest.id', $case->id)
            ->where('legacyRequest.status', 'investigating')
            ->where('application', null)
            ->where('blocked', null));

        // New applications are not taken as support tickets any more.
        $this->post(route('support-cases.store'), ['subject' => 'Seller access request', 'message' => 'again', 'priority' => 'normal'])
            ->assertSessionHasErrors('subject');
        $this->assertSame(1, SupportCase::query()->count());
        $this->assertDatabaseHas('support_cases', ['id' => $case->id, 'status' => 'investigating']);

        // It does not stand in the way: the application can be started and sent, and then replaces it.
        $application = $this->readyApplication($user);
        $this->post(route('sell.application.submit'), ['terms' => true])->assertSessionHasNoErrors();
        $this->assertSame(SupplierApplicationStatus::Submitted, $application->fresh()->status);
        $this->assertDatabaseHas('support_cases', ['id' => $case->id, 'status' => 'resolved']);
        $this->assertFalse($user->fresh()->canSell());
    }

    public function test_a_document_belongs_to_one_application(): void
    {
        $first = $this->readyApplication(User::factory()->create());
        $second = $this->readyApplication(User::factory()->create());
        $document = SupplierApplicationDocument::query()->where('supplier_application_id', $first->id)->firstOrFail();

        $this->actingAs($second->user)->delete(route('sell.documents.destroy', $document))->assertNotFound();
        $this->actingAs($this->admin())->get(route('admin.supplier-applications.documents.show', [$second, $document]))->assertNotFound();

        $this->actingAs($first->user)->delete(route('sell.documents.destroy', $document))->assertSessionHasNoErrors();
        Storage::disk('local')->assertMissing($document->path);
    }

    public function test_the_phone_is_required_but_verifying_it_is_not(): void
    {
        $user = User::factory()->create(['mobile_verified_at' => null]);

        $this->actingAs($user)->post(route('sell.application.step', 1), $this->business(['business_phone' => '']))
            ->assertSessionHasErrors('business_phone');

        $application = $this->readyApplication($user);
        $this->post(route('sell.application.submit'), ['terms' => true])->assertSessionHasNoErrors();
        $this->assertSame(SupplierApplicationStatus::Submitted, $application->fresh()->status);
        $this->assertFalse((bool) $application->fresh()->phone_verified);
    }

    public function test_approval_is_refused_for_an_incomplete_application(): void
    {
        $application = $this->readyApplication();
        $this->post(route('sell.application.submit'), ['terms' => true])->assertSessionHasNoErrors();

        // Something goes missing after it was sent (a paper removed, or the rules changed).
        $application->documents()->where('type', 'id_front')->get()->each(function (SupplierApplicationDocument $document): void {
            Storage::disk($document->disk)->delete($document->path);
            $document->delete();
        });

        $admin = $this->admin();
        $this->actingAs($admin)->post(route('admin.supplier-applications.approve', $application))
            ->assertSessionHasErrors('application');

        $this->assertSame(SupplierApplicationStatus::Submitted, $application->fresh()->status);
        $this->assertSame(UserRole::Customer, $application->user->fresh()->role);
    }

    public function test_an_applicant_cannot_approve_or_grant_themselves_supplier_access(): void
    {
        $application = $this->readyApplication();
        $user = $application->user;
        $this->post(route('sell.application.submit'), ['terms' => true]);

        $this->post(route('admin.supplier-applications.approve', $application))->assertForbidden();
        $this->post(route('admin.supplier-applications.request-changes', $application), ['note' => 'Nothing to see'])->assertForbidden();
        $this->get(route('admin.supplier-applications.show', $application))->assertForbidden();
        $this->patch(route('admin.settings.documents.update'), ['documents' => ['id_front' => 'off']])->assertForbidden();
        $this->post(route('seller.products.store'), ['name' => 'Mine'])->assertForbidden();

        // Once sent, the answers can no longer be changed by the applicant.
        $this->post(route('sell.application.step', 1), $this->business(['shop_name' => 'Changed']))->assertSessionHasErrors('application');
        $this->assertFalse($user->fresh()->canSell());
        $this->assertSame('Kampala Crafts', $application->fresh()->shop_name);
    }
}
