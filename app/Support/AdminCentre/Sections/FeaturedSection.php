<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\FeaturedPlacement;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\ContentService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<FeaturedPlacement> */
class FeaturedSection extends Section
{
    public function viewers(): array
    {
        return ['operations'];
    }

    public function title(): string
    {
        return 'Featured Products and Shops';
    }

    public function description(): string
    {
        return 'Products and shops picked by staff for the homepage. Only live products and open shops can be featured.';
    }

    public function empty(): string
    {
        return 'Nothing is featured. Feature a live product or an open shop with its number.';
    }

    protected function query(Request $request): Builder
    {
        return FeaturedPlacement::query()->orderBy('slot')->orderBy('position');
    }

    public function columns(): array
    {
        return [self::col('what', 'Featured'), self::col('type', 'Kind'), self::col('slot', 'Where'), self::col('position', 'Order', 'count'), self::col('since', 'Since', 'date')];
    }

    protected function row(Model $record): array
    {
        $name = $record->subject_type === 'product'
            ? Product::query()->whereKey($record->subject_id)->value('name')
            : SellerProfile::query()->whereKey($record->subject_id)->value('business_name');

        return [
            'id' => (string) $record->id,
            'what' => (string) ($name ?? '#'.$record->subject_id),
            'type' => $record->subject_type === 'product' ? 'Product' : 'Shop',
            'slot' => ucfirst($record->slot),
            'position' => $record->position,
            'since' => self::isoDate($record->created_at),
        ];
    }

    public function find(string $id): ?Model
    {
        return FeaturedPlacement::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $row = $this->row($record);

        return [
            'title' => $row['what'],
            'subtitle' => $row['type'].' on '.$row['slot'],
            'facts' => [['Order', $record->position, 'count'], ['Since', $row['since'], 'date']],
            'links' => [['label' => 'Open it', 'section' => $record->subject_type === 'product' ? 'products' : 'shops', 'record' => (string) $record->subject_id]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        return self::isRole($viewer, 'operations') ? [self::action('remove', 'Stop featuring', true, [], true)] : [];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);

        if ($action === 'remove') {
            app(ContentService::class)->unfeature($actor, $record, self::reason($input));

            return 'No longer featured.';
        }

        return parent::act($record, $action, $input, $actor);
    }

    public function creator(User $viewer): ?array
    {
        return self::isRole($viewer, 'operations') ? ['label' => 'Feature something', 'fields' => [
            self::field('type', 'Kind', 'select', self::options(['product' => 'Product', 'shop' => 'Shop'])),
            self::field('subject', 'Its number (from Products or Shops)', 'number'),
        ]] : null;
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        app(ContentService::class)->feature($actor, self::input($input, 'type', 20), (int) self::input($input, 'subject', 20));

        return 'Featured.';
    }
}
