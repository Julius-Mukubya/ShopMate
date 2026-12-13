<?php

namespace App\Services;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Announcement;
use App\Models\Banner;
use App\Models\Campaign;
use App\Models\FeaturedPlacement;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\HomepageBanners;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/** Homepage banners, featured placements, campaigns and announcements, managed by staff. */
class ContentService
{
    public const AUDIENCES = ['everyone' => 'Everyone', 'customers' => 'Customers', 'suppliers' => 'Suppliers', 'brokers' => 'Brokers', 'staff' => 'Staff'];

    /**
     * Creates or changes a banner. A new picture replaces the old one; the old file is removed only when no other banner uses it.
     *
     * @param  array<string, mixed>  $data
     */
    public function saveBanner(User $actor, array $data, ?Banner $banner = null, ?UploadedFile $image = null, bool $removeImage = false, ?UploadedFile $mobileImage = null, bool $removeMobileImage = false): Banner
    {
        return DB::transaction(function () use ($actor, $data, $banner, $image, $removeImage, $mobileImage, $removeMobileImage): Banner {
            $banner ??= new Banner(['created_by' => $actor->id]);
            $old = [$banner->image_path, $banner->mobile_image_path];

            if (! $banner->exists && ! isset($data['position']) && isset($data['placement'])) {
                $data['position'] = (int) Banner::query()->where('placement', $data['placement'])->max('position') + 1;
            }

            $banner->fill($data);
            $images = app(ProductImageService::class);
            $complete = $banner->isImageBanner();

            if ($image !== null) {
                // A finished advertisement is kept large and sharp so its small lettering stays legible.
                $banner->image_path = $complete ? $images->storeBanner($image, 2400, 'banners', 96) : $images->storeBanner($image);
            } elseif ($removeImage) {
                $banner->image_path = null;
            }

            // The phone picture belongs to complete-image banners only.
            if (! $complete || $removeMobileImage) {
                $banner->mobile_image_path = null;
            }

            if ($complete && $mobileImage !== null) {
                $banner->mobile_image_path = $images->storeBanner($mobileImage, 1600, 'banners', 96);
            }

            // A complete image replaces the built-in art, which belongs to the custom design.
            if ($complete) {
                $banner->art = null;
            }

            $banner->save();

            foreach ($old as $path) {
                $this->releasePicture($path, $banner);
            }

            AdminAction::record($actor, 'banner_changed', null, ['title' => $banner->title, 'kind' => $banner->kind, 'placement' => $banner->placement, 'active' => $banner->is_active, 'picture' => $image !== null], $banner);

            return $banner;
        });
    }

    public function deleteBanner(User $actor, Banner $banner): void
    {
        DB::transaction(function () use ($actor, $banner): void {
            $paths = [$banner->image_path, $banner->mobile_image_path];
            AdminAction::record($actor, 'banner_changed', null, ['title' => $banner->title, 'change' => 'deleted'], $banner);
            $banner->delete();

            foreach ($paths as $path) {
                $this->releasePicture($path, null);
            }
        });
    }

    /**
     * Puts the banners of one placement in the order given; banners not listed keep their place after them.
     *
     * @param  array<int, mixed>  $ids
     */
    public function reorderBanners(User $actor, string $placement, array $ids): void
    {
        DB::transaction(function () use ($actor, $placement, $ids): void {
            $rows = Banner::query()->where('placement', $placement)->orderBy('position')->orderBy('id')->get()->keyBy('id');
            $ordered = collect($ids)->map(fn ($id) => (int) $id)->filter(fn (int $id) => $rows->has($id))->unique()->values();
            $rest = $rows->keys()->diff($ordered)->values();

            foreach ($ordered->concat($rest)->values() as $index => $id) {
                Banner::query()->whereKey($id)->update(['position' => $index + 1]);
            }

            AdminAction::record($actor, 'banner_changed', null, ['placement' => $placement, 'change' => 'reordered']);
        });
    }

    /** Removes an uploaded file once nothing refers to it. */
    private function releasePicture(?string $path, ?Banner $keeping): void
    {
        if ($path === null || ($keeping !== null && in_array($path, [$keeping->image_path, $keeping->mobile_image_path], true))) {
            return;
        }

        if (! Banner::query()->where(fn ($q) => $q->where('image_path', $path)->orWhere('mobile_image_path', $path))->exists()) {
            Storage::disk((string) config('catalog.images.disk', 'public'))->delete($path);
        }
    }

    /**
     * What the homepage shows today: every eligible carousel banner in order, and the first eligible banner of each
     * promotional placement. An empty placement is simply empty; nothing built in takes its place.
     *
     * @return array{carousel: array<int, array<string, mixed>>, top: array<string, mixed>|null, bottom: array<string, mixed>|null}
     */
    public function homeBanners(): array
    {
        $live = Banner::query()->live()->whereIn('placement', array_keys(HomepageBanners::PLACEMENTS))
            ->orderBy('position')->orderBy('id')->get()
            ->filter(fn (Banner $banner): bool => $banner->whyNotShowing() === null);
        $of = fn (string $placement) => $live->where('placement', $placement);

        return [
            'carousel' => $of(HomepageBanners::CAROUSEL)->map(fn (Banner $banner): array => $banner->toCard())->values()->all(),
            'top' => $of(HomepageBanners::SECONDARY_TOP)->first()?->toCard(),
            'bottom' => $of(HomepageBanners::SECONDARY_BOTTOM)->first()?->toCard(),
        ];
    }

    /**
     * Products staff chose for the homepage, in their order, that may be shown now: published, public, with a picture,
     * from a shop that may sell. A choice never overrides moderation, suspension, privacy or request-only products.
     *
     * @return list<int>
     */
    public function featuredProductIds(int $limit = 10): array
    {
        $ids = $this->placements('product')->pluck('subject_id')->map(fn ($id): int => (int) $id)->all();

        if ($ids === []) {
            return [];
        }

        $eligible = Product::query()->published()->whereHas('primaryImage')->whereIn('products.id', $ids)->pluck('products.id')->map(fn ($id): int => (int) $id)->all();

        return array_slice(array_values(array_filter($ids, fn (int $id): bool => in_array($id, $eligible, true))), 0, $limit);
    }

    /**
     * Shops staff chose, in their order, that are open (not paused or suspended) and have something published to show.
     *
     * @return list<int> seller profile ids
     */
    public function featuredShopIds(int $limit = 8): array
    {
        $ids = $this->placements('shop')->pluck('subject_id')->map(fn ($id): int => (int) $id)->all();

        if ($ids === []) {
            return [];
        }

        $owners = SellerProfile::query()->open()->whereIn('seller_profiles.id', $ids)->pluck('seller_profiles.user_id', 'seller_profiles.id');
        $selling = Product::query()->published()->whereIn('products.seller_id', $owners->values())->distinct()->pluck('products.seller_id')->all();
        $eligible = $owners->filter(fn ($owner): bool => in_array($owner, $selling, true))->keys()->map(fn ($id): int => (int) $id)->all();

        return array_slice(array_values(array_filter($ids, fn (int $id): bool => in_array($id, $eligible, true))), 0, $limit);
    }

    /** @return Collection<int, FeaturedPlacement> the staff's picks of one kind that are within their dates, in order */
    public function placements(string $type): Collection
    {
        $today = today()->toDateString();

        return FeaturedPlacement::query()->where('subject_type', $type)->where('slot', 'home')
            ->where(fn ($q) => $q->whereNull('starts_on')->orWhereDate('starts_on', '<=', $today))
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhereDate('ends_on', '>=', $today))
            ->orderBy('position')->orderBy('id')->get();
    }

    /** @param  array<int, mixed>  $ids */
    public function reorderFeatured(User $actor, string $type, array $ids): void
    {
        DB::transaction(function () use ($actor, $type, $ids): void {
            $rows = FeaturedPlacement::query()->where('subject_type', $type)->where('slot', 'home')->orderBy('position')->orderBy('id')->get()->keyBy('id');
            $ordered = collect($ids)->map(fn ($id) => (int) $id)->filter(fn (int $id) => $rows->has($id))->unique()->values();

            foreach ($ordered->concat($rows->keys()->diff($ordered))->values() as $index => $id) {
                FeaturedPlacement::query()->whereKey($id)->update(['position' => $index + 1]);
            }

            AdminAction::record($actor, 'featured_changed', null, ['change' => 'reordered', 'kind' => $type]);
        });
    }

    /** Features or un-features an approved campaign, and keeps their order. */
    public function setCampaignFeatured(User $actor, Campaign $campaign, bool $featured): void
    {
        if ($featured && $campaign->status !== ProductStatus::Approved) {
            throw ValidationException::withMessages(['campaign' => 'Only an approved campaign can be featured.']);
        }

        $campaign->forceFill(['featured_position' => $featured ? ((int) Campaign::query()->max('featured_position') + 1) : null])->save();
        AdminAction::record($actor, 'featured_changed', null, ['change' => $featured ? 'campaign featured' : 'campaign removed', 'campaign' => $campaign->title], $campaign);
    }

    /** @param  array<int, mixed>  $ids */
    public function reorderCampaigns(User $actor, array $ids): void
    {
        DB::transaction(function () use ($actor, $ids): void {
            $rows = Campaign::query()->whereNotNull('featured_position')->orderBy('featured_position')->get()->keyBy('id');
            $ordered = collect($ids)->map(fn ($id) => (int) $id)->filter(fn (int $id) => $rows->has($id))->unique()->values();

            foreach ($ordered->concat($rows->keys()->diff($ordered))->values() as $index => $id) {
                Campaign::query()->whereKey($id)->update(['featured_position' => $index + 1]);
            }

            AdminAction::record($actor, 'featured_changed', null, ['change' => 'campaigns reordered']);
        });
    }

    public function feature(User $actor, string $subjectType, int $subjectId, string $slot = 'home'): FeaturedPlacement
    {
        $exists = match ($subjectType) {
            'product' => Product::query()->published()->whereKey($subjectId)->exists(),
            'shop' => SellerProfile::query()->open()->whereKey($subjectId)->exists(),
            default => false,
        };

        if (! $exists) {
            throw ValidationException::withMessages(['subject' => 'Only a live product or an open shop can be featured.']);
        }

        $placement = FeaturedPlacement::query()->firstOrCreate(
            ['subject_type' => $subjectType, 'subject_id' => $subjectId, 'slot' => $slot],
            ['position' => (int) FeaturedPlacement::query()->where('slot', $slot)->max('position') + 1, 'created_by' => $actor->id],
        );
        AdminAction::record($actor, 'featured_changed', null, ['change' => 'featured', 'subject' => "{$subjectType} #{$subjectId}"], $placement);

        return $placement;
    }

    public function unfeature(User $actor, FeaturedPlacement $placement, string $reason): void
    {
        AdminAction::record($actor, 'featured_changed', null, ['change' => 'removed', 'subject' => "{$placement->subject_type} #{$placement->subject_id}"], $placement, $reason);
        $placement->delete();
    }

    public function saveAnnouncement(User $actor, string $title, string $body, string $audience): Announcement
    {
        if (! array_key_exists($audience, self::AUDIENCES)) {
            throw ValidationException::withMessages(['audience' => 'Choose who it is for.']);
        }

        return Announcement::query()->create(['title' => $title, 'body' => $body, 'audience' => $audience, 'status' => 'draft', 'created_by' => $actor->id]);
    }

    /** Sends a draft announcement as an in-app notice to its audience. Once. */
    public function publish(Announcement $announcement, User $actor): void
    {
        DB::transaction(function () use ($announcement, $actor): void {
            $locked = Announcement::query()->whereKey($announcement->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== 'draft') {
                throw ValidationException::withMessages(['announcement' => 'This announcement has already been sent.']);
            }

            $count = 0;
            $this->audience($locked->audience)->chunkById(500, function ($users) use ($locked, &$count): void {
                foreach ($users as $user) {
                    $user->notify(new AppNotice('announcements', $locked->title, mb_substr($locked->body, 0, 500)));
                    $count++;
                }
            });

            $locked->update(['status' => 'published', 'published_at' => now(), 'recipients_count' => $count]);
            AdminAction::record($actor, 'announcement_published', null, ['audience' => $locked->audience, 'recipients' => $count], $locked);
        });
    }

    /** @return Builder<User> */
    private function audience(string $audience): Builder
    {
        $query = User::query()->whereNull('closed_at')->whereNull('suspended_at');

        return match ($audience) {
            'customers' => $query->where('role', UserRole::Customer),
            'suppliers' => $query->where('role', UserRole::Seller),
            'brokers' => $query->where('role', UserRole::Broker),
            'staff' => $query->whereIn('role', [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance]),
            default => $query,
        };
    }
}
