<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\Announcement;
use App\Models\Banner;
use App\Models\FeaturedPlacement;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/** Homepage banners, featured placements and announcements, managed by staff. */
class ContentService
{
    public const AUDIENCES = ['everyone' => 'Everyone', 'customers' => 'Customers', 'suppliers' => 'Suppliers', 'brokers' => 'Brokers', 'staff' => 'Staff'];

    /** @param  array<string, mixed>  $data */
    public function saveBanner(User $actor, array $data, ?Banner $banner = null): Banner
    {
        $banner ??= new Banner(['created_by' => $actor->id]);
        $banner->fill($data)->save();
        AdminAction::record($actor, 'banner_changed', null, ['title' => $banner->title, 'active' => $banner->is_active], $banner);

        return $banner;
    }

    /** The built-in homepage hero pictures staff may replace. Keep in step with resources/js/data/home/hero-content.ts. */
    public const HERO_SLOTS = ['everything-within-reach', 'big-choices', 'favourite-shop', 'request-a-product', 'fashion', 'electronics'];

    private const HERO_PLACEMENT = 'hero:';

    /**
     * What staff changed on the built-in hero, by slot. A slot with no entry
     * (or switched off) shows the built-in design.
     *
     * @return array<string, array{heading: string|null, description: string|null, href: string|null, image: string|null, active: bool}>
     */
    public function heroSlides(bool $activeOnly = true): array
    {
        $rows = Banner::query()->where('placement', 'like', self::HERO_PLACEMENT.'%')
            ->when($activeOnly, fn ($q) => $q->where('is_active', true))->get();
        $slides = [];

        foreach ($rows as $row) {
            $slot = substr($row->placement, strlen(self::HERO_PLACEMENT));

            if (in_array($slot, self::HERO_SLOTS, true)) {
                $slides[$slot] = [
                    'heading' => $row->title !== '' ? $row->title : null,
                    'description' => $row->subtitle,
                    'href' => $row->link_url,
                    'image' => $row->image_path === null ? null : Storage::disk((string) config('catalog.images.disk', 'public'))->url($row->image_path),
                    'active' => $row->is_active,
                ];
            }
        }

        return $slides;
    }

    /**
     * Changes one built-in hero slot. Anything left empty keeps the built-in
     * text or picture. A new picture replaces (and removes) the previous one.
     *
     * @param  array{heading?: string|null, description?: string|null, href?: string|null, active?: bool}  $data
     */
    public function saveHeroSlot(User $actor, string $slot, array $data, ?UploadedFile $image = null): void
    {
        if (! in_array($slot, self::HERO_SLOTS, true)) {
            throw ValidationException::withMessages(['slot' => 'This banner does not exist.']);
        }

        DB::transaction(function () use ($actor, $slot, $data, $image): void {
            $banner = Banner::query()->where('placement', self::HERO_PLACEMENT.$slot)->lockForUpdate()->first()
                ?? new Banner(['placement' => self::HERO_PLACEMENT.$slot, 'created_by' => $actor->id]);
            $old = $banner->image_path;

            $banner->fill([
                'title' => (string) ($data['heading'] ?? ''),
                'subtitle' => $data['description'] ?? null,
                'link_url' => $data['href'] ?? null,
                'is_active' => (bool) ($data['active'] ?? true),
            ]);

            if ($image !== null) {
                $banner->image_path = app(ProductImageService::class)->storeBanner($image);
            }

            $banner->save();

            if ($image !== null && $old !== null) {
                Storage::disk((string) config('catalog.images.disk', 'public'))->delete($old);
            }

            AdminAction::record($actor, 'banner_changed', null, ['slot' => $slot, 'active' => $banner->is_active, 'picture' => $image !== null], $banner);
        });
    }

    /** Puts one slot back to the built-in design. */
    public function resetHeroSlot(User $actor, string $slot): void
    {
        $banner = Banner::query()->where('placement', self::HERO_PLACEMENT.$slot)->first();

        if ($banner === null) {
            return;
        }

        if ($banner->image_path !== null) {
            Storage::disk((string) config('catalog.images.disk', 'public'))->delete($banner->image_path);
        }

        AdminAction::record($actor, 'banner_changed', null, ['slot' => $slot, 'change' => 'reset to built-in'], $banner);
        $banner->delete();
    }

    /**
     * Banners showing today, in order.
     *
     * @return list<Banner>
     */
    public function liveBanners(string $placement = 'home_hero'): array
    {
        return array_values(Banner::query()->where('placement', $placement)->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_on')->orWhere('starts_on', '<=', today()))
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', today()))
            ->orderBy('position')->get()->all());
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
