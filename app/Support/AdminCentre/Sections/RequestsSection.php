<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\OfferStatus;
use App\Enums\RequestStatus;
use App\Models\AdminAction;
use App\Models\ContentReport;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Services\SourcingRequestService;
use App\Support\AdminCentre\Section;
use App\Support\Catalog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Buyer requests, for oversight. Offers are sealed from the public and from other traders; staff open them only on
 * purpose, with a reason, and each opening is written to the activity log. Looking at the list or refreshing a page
 * never opens them.
 *
 * @extends Section<SourcingRequest>
 */
class RequestsSection extends Section
{
    /** How long one deliberate opening of the offers stays open for the person who made it. */
    private const REVEAL_MINUTES = 60;

    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Buyer Requests';
    }

    public function description(): string
    {
        return 'What buyers asked for, where each request stands, and how many became orders.';
    }

    public function empty(): string
    {
        return 'No buyer requests yet.';
    }

    protected function query(Request $request): Builder
    {
        return SourcingRequest::query()->with('buyer:id,name')->withCount('offers')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('title', 'Request'), self::col('buyer', 'Buyer'), self::col('quantity', 'Quantity', 'count'),
            self::col('offers', 'Offers', 'count'), self::col('reports', 'Reports', 'count'), self::col('status', 'Status', 'status'), self::col('created', 'Asked', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'title' => $record->title,
            'buyer' => $record->buyer->name,
            'quantity' => $record->quantity,
            'offers' => (int) $record->getAttribute('offers_count'),
            'reports' => ContentReport::query()->where('subject_type', 'request')->where('subject_id', $record->id)->where('status', 'open')->count(),
            'status' => $record->effectiveStatus(),
            'created' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'status', 'label' => 'Status', 'options' => self::options([
                'open' => 'Open', 'offers_received' => 'Offers received', 'offer_selected' => 'Offer selected', 'order_placed' => 'Order placed',
                'completed' => 'Completed', 'cancelled' => 'Cancelled', 'expired' => 'Expired', 'reported' => 'Reported',
            ])],
            ['id' => 'category', 'label' => 'Category', 'options' => self::options(collect(Catalog::categories())->mapWithKeys(fn (array $c): array => [$c['id'] => $c['name']])->all())],
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $like = '%'.addcslashes($term, '%_\\').'%';
        $query->where(fn (Builder $q) => $q->where('title', 'like', $like)->orWhereHas('buyer', fn (Builder $b) => $b->where('name', 'like', $like)));
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $chosen['status'] === 'reported'
                ? $query->whereIn('id', ContentReport::query()->where('subject_type', 'request')->where('status', 'open')->select('subject_id'))
                : $query->where('status', $chosen['status']);
        }

        if (isset($chosen['category'])) {
            $query->where('category', $chosen['category']);
        }
    }

    public function summary(User $viewer): array
    {
        $total = SourcingRequest::query()->count();
        $ordered = SourcingRequest::query()->whereIn('status', [RequestStatus::OrderPlaced->value, RequestStatus::Completed->value])->count();
        $answered = SourcingRequest::query()->whereHas('offers', fn (Builder $o) => $o->whereNotIn('status', [OfferStatus::AwaitingSupplier->value, OfferStatus::SupplierDeclined->value]))->count();
        $top = SourcingRequest::query()->select('category', DB::raw('count(*) as total'))->groupBy('category')->orderByDesc('total')->limit(3)->get()
            ->map(fn (SourcingRequest $row): string => (Catalog::categoryName($row->category) ?? $row->category).' ('.$row->getAttribute('total').')')->implode(', ');

        return [
            ['label' => 'Open now', 'value' => SourcingRequest::query()->live()->count(), 'kind' => 'count'],
            ['label' => 'Choices being held', 'value' => SourcingRequest::query()->where('status', RequestStatus::OfferSelected->value)->count(), 'kind' => 'count'],
            ['label' => 'Reported', 'value' => ContentReport::query()->where('subject_type', 'request')->where('status', 'open')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Requests answered', 'value' => $total === 0 ? '-' : round($answered / $total * 100).'% of '.$total, 'kind' => 'text'],
            ['label' => 'Became an order', 'value' => $total === 0 ? '-' : $ordered.' ('.round($ordered / $total * 100).'%)', 'kind' => 'text'],
            ['label' => 'Most asked for', 'value' => $top === '' ? '-' : $top, 'kind' => 'text'],
        ];
    }

    public function find(string $id): ?Model
    {
        return SourcingRequest::query()->with(['buyer'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        // Reading this page never writes to the activity log. The offers are shown only after a deliberate opening.
        $open = $this->revealed($record, $viewer);
        $offers = $open ? RequestOffer::query()->where('sourcing_request_id', $record->id)->with('user:id,name')->orderBy('id')->get() : collect();

        return [
            'title' => $record->title,
            'subtitle' => 'Asked by '.$record->buyer->name,
            'status' => $record->effectiveStatus(),
            'facts' => [
                ['Category', $record->category.($record->subcategory ? ' / '.$record->subcategory : ''), 'text'],
                ['Photos', $record->images()->count(), 'count'],
                ['Expires', $record->expires_at?->toDateString() ?? '-', 'text'],
                ['Closed because', $record->closed_reason ?? '-', 'text'],
                ['Description', $record->description, 'text'],
                ['Quantity', $record->quantity, 'count'],
                ['Budget', trim(($record->budget_min ?? '').' - '.($record->budget_max ?? ''), ' -') ?: '-', 'text'],
                ['Offers sent', RequestOffer::query()->where('sourcing_request_id', $record->id)->count(), 'count'],
                ['Offers still open', RequestOffer::query()->where('sourcing_request_id', $record->id)->whereIn('status', [...OfferStatus::live(), OfferStatus::Selected->value])->count(), 'count'],
                ['Offer details', $open ? 'Open for you for '.self::REVEAL_MINUTES.' minutes' : 'Hidden. Use "Open the offers" and give a reason.', 'text'],
            ],
            'tables' => $open ? [[
                'title' => 'Offers',
                'columns' => [self::col('from', 'From'), self::col('kind', 'Kind'), self::col('price', 'Unit price', 'money'), self::col('estimate', 'Delivery'), self::col('status', 'Status', 'status')],
                'rows' => $offers->map(fn (RequestOffer $o): array => [
                    'id' => (string) $o->id, 'from' => $o->user->name, 'kind' => $o->kind, 'price' => (float) $o->unit_price,
                    'estimate' => $o->delivery_estimate ?? '-', 'status' => $o->status,
                ])->values()->all(),
            ]] : [],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        $actions = [];

        if (! $this->revealed($record, $viewer)) {
            $actions[] = self::action('reveal_offers', 'Open the offers', true, [], false, 'Recorded in the activity log with your reason.');
        }

        if (self::isRole($viewer, 'operations') && in_array($record->status, [...RequestStatus::live(), RequestStatus::OfferSelected->value], true)) {
            $actions[] = self::action('take_down', 'Take down (spam or abuse)', true, [], true);
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        return match ($action) {
            'reveal_offers' => $this->reveal($record, $actor, self::reason($input)),
            'take_down' => $this->takeDown($record, $actor, self::reason($input)),
            default => parent::act($record, $action, $input, $actor),
        };
    }

    private function reveal(SourcingRequest $record, User $actor, string $reason): string
    {
        abort_unless($this->canView($actor), 403);
        AdminAction::record($actor, 'request_offers_viewed', $record->buyer, ['offers' => RequestOffer::query()->where('sourcing_request_id', $record->id)->count()], $record, $reason);

        return 'The offers are open for you for '.self::REVEAL_MINUTES.' minutes. This was recorded.';
    }

    private function takeDown(SourcingRequest $record, User $actor, string $reason): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        app(SourcingRequestService::class)->moderate($record, $actor, $reason);
        AdminAction::record($actor, 'request_taken_down', $record->buyer, ['title' => $record->title], $record, $reason);

        ContentReport::query()->where('subject_type', 'request')->where('subject_id', $record->id)->where('status', 'open')
            ->update(['status' => 'actioned', 'resolved_by' => $actor->id, 'resolved_at' => now(), 'resolution_note' => $reason]);

        return 'The request was taken down and the people involved were told.';
    }

    /** Whether this person deliberately opened the offers of this request recently. */
    private function revealed(Model $record, User $viewer): bool
    {
        return AdminAction::query()->where('action', 'request_offers_viewed')->where('actor_id', $viewer->id)
            ->where('subject_type', AdminAction::subjectType($record))->where('subject_id', $record->getKey())
            ->where('created_at', '>=', now()->subMinutes(self::REVEAL_MINUTES))->exists();
    }
}
