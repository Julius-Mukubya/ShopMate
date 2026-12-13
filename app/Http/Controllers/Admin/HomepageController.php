<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Models\Banner;
use App\Models\Campaign;
use App\Models\FeaturedPlacement;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\ContentService;
use App\Support\Catalog;
use App\Support\HomepageBanners;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Homepage Management for operations staff: banners, featured products and shops, and featured campaigns. Every change is
 * written to the admin activity log by ContentService, and every answer is the full, current state of the screen.
 */
class HomepageController extends Controller
{
    public function __construct(private readonly ContentService $content) {}

    public function index(): JsonResponse
    {
        return $this->state();
    }

    public function storeBanner(Request $request): JsonResponse
    {
        $this->content->saveBanner($this->actor($request), ...$this->bannerInput($request));

        return $this->state();
    }

    public function updateBanner(Request $request, Banner $banner): JsonResponse
    {
        $this->content->saveBanner($this->actor($request), ...$this->bannerInput($request, $banner));

        return $this->state();
    }

    public function destroyBanner(Request $request, Banner $banner): JsonResponse
    {
        $this->content->deleteBanner($this->actor($request), $banner);

        return $this->state();
    }

    public function reorderBanners(Request $request): JsonResponse
    {
        $data = $request->validate([
            'placement' => ['required', Rule::in(array_keys(HomepageBanners::PLACEMENTS))],
            'ids' => ['required', 'array', 'max:200'],
            'ids.*' => ['integer'],
        ]);
        $this->content->reorderBanners($this->actor($request), $data['placement'], $data['ids']);

        return $this->state();
    }

    /** Looks for a live product or an open shop to feature. */
    public function search(Request $request): JsonResponse
    {
        $data = $request->validate(['type' => ['required', Rule::in(['product', 'shop'])], 'q' => ['nullable', 'string', 'max:80']]);
        $term = '%'.mb_strtolower((string) ($data['q'] ?? '')).'%';

        $items = $data['type'] === 'product'
            ? Product::query()->published()->whereHas('primaryImage')->whereRaw('LOWER(products.name) LIKE ?', [$term])
                ->orderByDesc('products.id')->limit(8)->get(['products.id', 'products.name'])
                ->map(fn (Product $product): array => ['id' => $product->id, 'name' => $product->name])
            : SellerProfile::query()->open()->whereRaw('LOWER(seller_profiles.business_name) LIKE ?', [$term])
                ->orderBy('seller_profiles.business_name')->limit(8)->get(['seller_profiles.id', 'seller_profiles.business_name'])
                ->map(fn (SellerProfile $profile): array => ['id' => $profile->id, 'name' => $profile->business_name]);

        return response()->json(['items' => $items->values()]);
    }

    public function feature(Request $request): JsonResponse
    {
        $data = $request->validate(['type' => ['required', Rule::in(['product', 'shop'])], 'id' => ['required', 'integer']]);
        $this->content->feature($this->actor($request), $data['type'], (int) $data['id']);

        return $this->state();
    }

    public function unfeature(Request $request, FeaturedPlacement $placement): JsonResponse
    {
        $this->content->unfeature($this->actor($request), $placement, 'Removed from Homepage Management.');

        return $this->state();
    }

    public function reorderFeatured(Request $request): JsonResponse
    {
        $data = $request->validate(['type' => ['required', Rule::in(['product', 'shop'])], 'ids' => ['required', 'array', 'max:200'], 'ids.*' => ['integer']]);
        $this->content->reorderFeatured($this->actor($request), $data['type'], $data['ids']);

        return $this->state();
    }

    public function featureCampaign(Request $request, Campaign $campaign): JsonResponse
    {
        $this->content->setCampaignFeatured($this->actor($request), $campaign, $request->boolean('featured', true));

        return $this->state();
    }

    public function reorderCampaigns(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => ['required', 'array', 'max:200'], 'ids.*' => ['integer']]);
        $this->content->reorderCampaigns($this->actor($request), $data['ids']);

        return $this->state();
    }

    private function actor(Request $request): User
    {
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        return $actor;
    }

    /**
     * @return array{data: array<string, mixed>, banner: Banner|null, image: UploadedFile|null, removeImage: bool, mobileImage: UploadedFile|null, removeMobileImage: bool}
     */
    private function bannerInput(Request $request, ?Banner $banner = null): array
    {
        $complete = $request->input('kind') === HomepageBanners::KIND_IMAGE;
        $size = (int) config('catalog.images.max_kilobytes', 5120);
        $picture = ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.$size];

        $data = $request->validate([
            'kind' => ['required', Rule::in([HomepageBanners::KIND_CUSTOM, HomepageBanners::KIND_IMAGE])],
            // For a complete-image banner this is only the name staff see in this screen.
            'title' => ['required', 'string', 'max:120'],
            'subtitle' => ['nullable', 'string', 'max:200'],
            'cta_label' => ['nullable', 'string', 'max:40'],
            'alt_text' => ['nullable', 'string', 'max:200'],
            // Optional. Only a page on this site, so a banner cannot send shoppers elsewhere.
            'link_url' => ['nullable', 'string', 'max:255', 'regex:/^\/(?!\/)[^\s\\\\]*$/'],
            'placement' => ['required', Rule::in(array_keys(HomepageBanners::PLACEMENTS))],
            'theme' => [$complete ? 'nullable' : 'required', Rule::in(array_keys(HomepageBanners::THEMES))],
            'position' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'is_active' => ['nullable', 'boolean'],
            'starts_on' => ['nullable', 'date'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
            'remove_image' => ['nullable', 'boolean'],
            'remove_mobile_image' => ['nullable', 'boolean'],
            'image' => $picture,
            'mobile_image' => $picture,
        ], [
            'link_url.regex' => 'Link to a page on this site, starting with a single /.',
            'ends_on.after_or_equal' => 'The end date cannot be before the start date.',
            'image.max' => 'The picture must be smaller than '.round($size / 1024).' MB.',
            'mobile_image.max' => 'The phone picture must be smaller than '.round($size / 1024).' MB.',
            'image.mimes' => 'Use a JPG, PNG or WebP picture.',
            'mobile_image.mimes' => 'Use a JPG, PNG or WebP picture.',
        ]);

        $removing = $request->boolean('remove_image') && ! $request->hasFile('image');
        // A complete-image banner needs a picture of its own; a custom banner may also use the picture shipped with the site.
        $existing = $banner === null || $removing ? false : ($complete ? $banner->image_path !== null : ($banner->image_path !== null || $banner->art !== null));
        $hasPicture = $request->hasFile('image') || $existing;

        if ($request->boolean('is_active') && ! $hasPicture) {
            throw ValidationException::withMessages(['image' => $complete ? 'Upload the banner image before turning the banner on.' : 'Add a picture before turning the banner on.']);
        }

        $clean = fn (?string $value): ?string => ($value = trim((string) $value)) === '' ? null : $value;

        return [
            'data' => [
                'kind' => $data['kind'],
                'title' => trim($data['title']),
                'subtitle' => $complete ? null : $clean($data['subtitle'] ?? null),
                'cta_label' => $complete ? null : $clean($data['cta_label'] ?? null),
                'alt_text' => $complete ? $clean($data['alt_text'] ?? null) : null,
                'link_url' => $clean($data['link_url'] ?? null),
                'placement' => $data['placement'],
                'theme' => $complete ? null : $data['theme'],
                'is_active' => $request->boolean('is_active'),
                'starts_on' => $clean($data['starts_on'] ?? null),
                'ends_on' => $clean($data['ends_on'] ?? null),
                ...(isset($data['position']) ? ['position' => (int) $data['position']] : []),
            ],
            'banner' => $banner,
            'image' => $request->file('image'),
            'removeImage' => $removing,
            'mobileImage' => $data['placement'] === HomepageBanners::CAROUSEL ? $request->file('mobile_image') : null,
            'removeMobileImage' => $request->boolean('remove_mobile_image'),
        ];
    }

    private function state(): JsonResponse
    {
        $banners = Banner::query()->whereIn('placement', array_keys(HomepageBanners::PLACEMENTS))->orderBy('placement')->orderBy('position')->orderBy('id')->get();
        $firstShowing = [];

        $bannerRows = $banners->map(function (Banner $banner) use (&$firstShowing): array {
            $reason = $banner->whyNotShowing();

            // A promotional place shows one banner: the first eligible one in order.
            if ($reason === null && $banner->placement !== HomepageBanners::CAROUSEL) {
                if (isset($firstShowing[$banner->placement])) {
                    $reason = 'Another banner comes first in this place, and only the first eligible banner is shown.';
                } else {
                    $firstShowing[$banner->placement] = true;
                }
            }

            return [
                'id' => $banner->id,
                'kind' => $banner->kind,
                'title' => $banner->title,
                'subtitle' => $banner->subtitle,
                'alt_text' => $banner->alt_text,
                'cta_label' => $banner->cta_label,
                'link_url' => $banner->link_url,
                'placement' => $banner->placement,
                'theme' => $banner->theme ?? 'royal',
                'position' => $banner->position,
                'is_active' => $banner->is_active,
                'starts_on' => $banner->starts_on?->toDateString(),
                'ends_on' => $banner->ends_on?->toDateString(),
                'hasPicture' => $banner->kind === HomepageBanners::KIND_IMAGE ? $banner->image_path !== null : ($banner->image_path !== null || $banner->art !== null),
                'hasMobilePicture' => $banner->mobile_image_path !== null,
                'showing' => $reason === null,
                'reason' => $reason,
                'card' => $banner->toCard(),
            ];
        })->values();

        return response()->json([
            'timezone' => (string) config('app.timezone'),
            'today' => today()->toDateString(),
            'placements' => HomepageBanners::PLACEMENTS,
            'themes' => HomepageBanners::THEMES,
            'imageSizes' => HomepageBanners::IMAGE_SIZES,
            'banners' => $bannerRows,
            'featuredProducts' => $this->featuredRows('product'),
            'featuredShops' => $this->featuredRows('shop'),
            'campaigns' => $this->campaignRows(),
        ]);
    }

    /** @return array<int, array<string, mixed>> */
    private function featuredRows(string $type): array
    {
        $placements = FeaturedPlacement::query()->where('subject_type', $type)->where('slot', 'home')->orderBy('position')->orderBy('id')->get();
        $eligible = array_flip($type === 'product' ? $this->content->featuredProductIds(1000) : $this->content->featuredShopIds(1000));
        $seen = [];

        return $placements->map(function (FeaturedPlacement $placement) use ($type, $eligible, &$seen): array {
            $name = $type === 'product'
                ? Product::query()->whereKey($placement->subject_id)->value('name')
                : SellerProfile::query()->whereKey($placement->subject_id)->value('business_name');
            $showing = isset($eligible[$placement->subject_id]);
            $duplicate = isset($seen[$placement->subject_id]);
            $seen[$placement->subject_id] = true;

            return [
                'id' => $placement->id,
                'subjectId' => $placement->subject_id,
                'name' => (string) ($name ?? 'Removed item'),
                'position' => $placement->position,
                'showing' => $showing && ! $duplicate,
                'reason' => $showing && ! $duplicate ? null : ($type === 'product'
                    ? 'Not shown: the product must be live, public, have a photo and belong to a shop that may sell.'
                    : 'Not shown: the shop must be open (not paused or suspended) and have a live product.'),
            ];
        })->values()->all();
    }

    /** @return array<int, array<string, mixed>> */
    private function campaignRows(): array
    {
        return Campaign::query()->with(['seller.sellerProfile', 'products' => fn ($query) => $query->published()->with('primaryImage')])
            ->orderByRaw('featured_position IS NULL')->orderBy('featured_position')->orderBy('ends_on')->orderBy('id')->limit(200)->get()
            ->map(function (Campaign $campaign): array {
                $bucket = match (true) {
                    $campaign->status === ProductStatus::Rejected => 'rejected',
                    $campaign->status !== ProductStatus::Approved => 'pending',
                    $campaign->starts_on->gt(today()) => 'upcoming',
                    $campaign->ends_on->lt(today()) => 'expired',
                    default => 'active',
                };
                $featured = $campaign->featured_position !== null;
                $reason = match (true) {
                    ! $featured => 'Not featured; it still shows in date order while it is running.',
                    $bucket !== 'active' => 'Featured, but only an approved campaign between its dates is shown.',
                    $campaign->products->isEmpty() => 'Featured, but none of its products can be shown now.',
                    default => null,
                };

                return [
                    ...Catalog::campaign($campaign),
                    'status' => $campaign->status->value,
                    'bucket' => $bucket,
                    'featured' => $featured,
                    'position' => $campaign->featured_position,
                    'productCount' => $campaign->products->count(),
                    'showing' => $featured && $reason === null,
                    'reason' => $reason,
                    'previews' => $campaign->products->map(fn (Product $product): ?string => $product->primaryImage?->thumbnailUrl())->filter()->take(3)->values()->all(),
                ];
            })->values()->all();
    }
}
