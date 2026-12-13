<?php

namespace App\Models;

use App\Support\HomepageBanners;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/**
 * A homepage banner managed by staff.
 *
 * @property int $id
 * @property string $title
 * @property string|null $subtitle
 * @property string|null $cta_label
 * @property string|null $alt_text
 * @property string $kind
 * @property string|null $mobile_image_path
 * @property string|null $image_path
 * @property string|null $art
 * @property string|null $link_url
 * @property string $placement
 * @property string|null $theme
 * @property int $position
 * @property bool $is_active
 * @property CarbonInterface|null $starts_on
 * @property CarbonInterface|null $ends_on
 * @property int|null $created_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['title', 'subtitle', 'cta_label', 'alt_text', 'kind', 'image_path', 'mobile_image_path', 'art', 'link_url', 'placement', 'theme', 'position', 'is_active', 'starts_on', 'ends_on', 'created_by'])]
class Banner extends Model
{
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'position' => 'integer',
            'starts_on' => 'date',
            'ends_on' => 'date',
        ];
    }

    /**
     * Banners that may be shown today: switched on, started, not ended, with words and a picture and a link on this site.
     * "Today" is the application's own day (config app.timezone), so a banner starts and stops with no one switching it.
     *
     * @param  Builder<Banner>  $query
     */
    public function scopeLive(Builder $query): void
    {
        $today = today()->toDateString();

        $query->where('is_active', true)
            ->where('title', '!=', '')
            ->where(fn (Builder $picture) => $picture->whereNotNull('image_path')->orWhereNotNull('art'))
            ->where(fn (Builder $start) => $start->whereNull('starts_on')->orWhereDate('starts_on', '<=', $today))
            ->where(fn (Builder $end) => $end->whereNull('ends_on')->orWhereDate('ends_on', '>=', $today));
    }

    /** Why this banner is not on the homepage right now, or null when it is. */
    public function whyNotShowing(): ?string
    {
        return match (true) {
            ! $this->is_active => 'Switched off.',
            trim($this->title) === '' => $this->kind === HomepageBanners::KIND_IMAGE ? 'It has no name.' : 'It has no heading.',
            $this->kind === HomepageBanners::KIND_IMAGE && $this->image_path === null => 'It has no banner image.',
            $this->image_path === null && $this->art === null => 'It has no picture.',
            $this->link_url !== null && ! HomepageBanners::isInternalLink($this->link_url) => 'Its link is not a page on this site.',
            $this->starts_on !== null && $this->starts_on->gt(today()) => 'Starts on '.$this->starts_on->toFormattedDateString().'.',
            $this->ends_on !== null && $this->ends_on->lt(today()) => 'Ended on '.$this->ends_on->toFormattedDateString().'.',
            default => null,
        };
    }

    public function isImageBanner(): bool
    {
        return $this->kind === HomepageBanners::KIND_IMAGE;
    }

    /** The picture to show: the uploaded one, else the one shipped with the site. */
    public function imageUrl(): ?string
    {
        if ($this->image_path !== null) {
            return $this->url($this->image_path);
        }

        return $this->art === null ? null : "/images/hero/{$this->art}.svg";
    }

    private function url(string $path): string
    {
        return Storage::disk((string) config('catalog.images.disk', 'public'))->url($path);
    }

    /**
     * What the homepage needs to draw this banner. A complete-image banner carries only its picture(s), a description for
     * screen readers and an optional link; a custom banner carries its words and colours. A button exists only when there
     * is both a link and button text.
     *
     * @return array<string, mixed>
     */
    public function toCard(): array
    {
        $theme = HomepageBanners::THEMES[$this->theme ?? ''] ?? HomepageBanners::THEMES['royal'];
        $image = $this->isImageBanner();

        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'heading' => $this->title,
            'description' => $image ? null : $this->subtitle,
            'alt' => $image ? ($this->alt_text ?: $this->title) : '',
            'action' => $image || $this->link_url === null ? null : ($this->cta_label ?: null),
            'href' => $this->link_url ?: null,
            'image' => $this->imageUrl(),
            'mobileImage' => $image && $this->mobile_image_path !== null ? $this->url($this->mobile_image_path) : null,
            'background' => $theme['background'],
            'tone' => $theme['tone'],
        ];
    }
}
