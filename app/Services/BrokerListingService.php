<?php

namespace App\Services;

use App\Enums\BrokerApplicationStatus;
use App\Enums\BrokerEarningModel;
use App\Enums\BrokerListingStatus;
use App\Models\AdminAction;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Where a broker's offer on a supplier's product is created, kept and ended.
 *
 * A broker holds one listing per product (the database refuses a second) and a
 * product has a limited number of broker positions, taken when a listing starts
 * or is approved (a request waiting for approval holds none). Both are decided here,
 * inside a transaction that locks the product, so two brokers asking at once
 * cannot take the same last position. Nothing here copies a product or stock.
 */
class BrokerListingService
{
    public function __construct(private readonly BrokerPricingService $pricing) {}

    /** How many brokers a product may have unless its supplier chose fewer. */
    public function defaultLimit(): int
    {
        return max(1, (int) PlatformSetting::getValue('broker_default_per_product', config('marketplace.broker_default_per_product', 5)));
    }

    /** The most brokers any supplier may give one product. */
    public function platformMaximum(): int
    {
        return max(1, (int) PlatformSetting::getValue('broker_platform_max_per_product', config('marketplace.broker_platform_max_per_product', 20)));
    }

    public function limitFor(Product $product): int
    {
        return max(1, min($product->max_brokers ?? $this->defaultLimit(), $this->platformMaximum()));
    }

    /** Positions in use: listings that are active or paused. */
    public function positionsUsed(Product $product): int
    {
        return BrokerListing::query()
            ->where('product_id', $product->id)
            ->whereIn('status', BrokerListingStatus::holdingPosition())
            ->count();
    }

    /**
     * Narrows products by how full they are, in the database, using each
     * product's own limit (its number, else the usual one, never above the highest).
     *
     * @param  Builder<Product>  $products
     * @param  'full'|'over'|'open'  $mode
     */
    public function whereFullness(Builder $products, string $mode): void
    {
        $holding = array_map(fn (BrokerListingStatus $status): string => $status->value, BrokerListingStatus::holdingPosition());
        $marks = implode(',', array_fill(0, count($holding), '?'));
        $used = "(select count(*) from broker_listings where broker_listings.product_id = products.id and broker_listings.status in ({$marks}))";
        $limit = 'CASE WHEN COALESCE(products.max_brokers, ?) < ? THEN COALESCE(products.max_brokers, ?) ELSE ? END';
        $default = $this->defaultLimit();
        $maximum = $this->platformMaximum();
        $operator = match ($mode) {
            'over' => '>',
            'open' => '<',
            default => '=',
        };

        $products->whereRaw("{$used} {$operator} ({$limit})", [...$holding, $default, $maximum, $default, $maximum]);
    }

    /** @return array{limit: int, used: int, open: int, over: bool} */
    public function capacity(Product $product): array
    {
        $limit = $this->limitFor($product);
        $used = $this->positionsUsed($product);

        return ['limit' => $limit, 'used' => $used, 'open' => max(0, $limit - $used), 'over' => $used > $limit];
    }

    /**
     * Starts (or restarts) a broker's listing of a product. A broker who already
     * holds a position keeps it; a broker without one needs a free position.
     *
     * @throws ValidationException
     */
    public function request(User $broker, Product $product, ?float $markupPercent): BrokerListing
    {
        try {
            return $this->requestOnce($broker, $product, $markupPercent);
        } catch (UniqueConstraintViolationException) {
            // Two requests from the same broker raced; the first one won. Use it.
            return $this->requestOnce($broker, $product, $markupPercent);
        }
    }

    private function requestOnce(User $broker, Product $product, ?float $markupPercent): BrokerListing
    {
        return DB::transaction(function () use ($broker, $product, $markupPercent): BrokerListing {
            // The lock makes simultaneous requests for one product take turns.
            $locked = Product::query()->whereKey($product->id)->lockForUpdate()->firstOrFail();

            if (! $locked->isPublished() || ! $locked->is_resellable) {
                throw ValidationException::withMessages(['product_id' => 'This product is not open for brokers.']);
            }

            $application = BrokerApplication::query()
                ->where('broker_id', $broker->id)
                ->where('seller_id', $locked->seller_id)
                ->where('status', BrokerApplicationStatus::Approved)
                ->first();

            if (! $application instanceof BrokerApplication) {
                throw ValidationException::withMessages(['product_id' => 'You must be an approved broker for this seller before listing their products.']);
            }

            $existing = BrokerListing::query()->where('broker_id', $broker->id)->where('product_id', $locked->id)->lockForUpdate()->first();
            $holds = $existing !== null && in_array($existing->status, BrokerListingStatus::holdingPosition(), true);
            $waiting = $existing?->status === BrokerListingStatus::AwaitingApproval;

            // A broker who already holds a place, or already waits for approval,
            // needs no new place. Anyone else needs one that is free right now.
            if (! $holds && ! $waiting && $this->positionsUsed($locked) >= $this->limitFor($locked)) {
                throw ValidationException::withMessages(['product_id' => 'This product has reached its maximum number of brokers. Choose another product.']);
            }

            $terms = $this->terms($locked, $application, $markupPercent);
            // Someone already waiting keeps waiting; anyone else starts at once
            // unless the supplier approves each broker for this product.
            $status = match (true) {
                $holds => BrokerListingStatus::Active,
                $waiting => BrokerListingStatus::AwaitingApproval,
                $locked->broker_requires_approval => BrokerListingStatus::AwaitingApproval,
                default => BrokerListingStatus::Active,
            };

            return BrokerListing::query()->updateOrCreate(
                ['broker_id' => $broker->id, 'product_id' => $locked->id],
                [
                    'seller_id' => $locked->seller_id,
                    'broker_application_id' => $application->id,
                    ...$terms,
                    'status' => $status,
                ],
            );
        });
    }

    /**
     * Brings a listing in line with the product's current terms, after the
     * supplier changed them. The broker gives a new markup when the old one no
     * longer fits. Commission needs nothing from the broker but this consent.
     *
     * @throws ValidationException
     */
    public function acceptTerms(User $broker, BrokerListing $listing, ?float $markupPercent): BrokerListing
    {
        abort_unless($listing->broker_id === $broker->id, 403);

        return DB::transaction(function () use ($listing, $markupPercent): BrokerListing {
            $locked = BrokerListing::query()->whereKey($listing->id)->lockForUpdate()->firstOrFail();
            $product = Product::query()->findOrFail($locked->product_id);
            $application = $locked->application;

            if (! in_array($locked->status, [BrokerListingStatus::Active, BrokerListingStatus::Paused, BrokerListingStatus::AwaitingApproval], true)
                || ! $application instanceof BrokerApplication || $application->status !== BrokerApplicationStatus::Approved) {
                throw ValidationException::withMessages(['status' => 'This listing can no longer be changed.']);
            }

            $locked->fill($this->terms($product, $application, $markupPercent ?? ((float) $locked->markup_percent ?: null)))->save();

            return $locked;
        });
    }

    /** The broker stops selling the product for good: the position is free again. */
    public function end(BrokerListing $listing): void
    {
        DB::transaction(function () use ($listing): void {
            $locked = BrokerListing::query()->whereKey($listing->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, BrokerListingStatus::live(), true)) {
                $locked->status = BrokerListingStatus::Ended;
                $locked->save();
            }
        });
    }

    /**
     * The supplier lets a waiting broker start. The position was held while the
     * broker waited, but a limit lowered since still stops it.
     *
     * @throws ValidationException
     */
    public function approve(BrokerListing $listing): BrokerListing
    {
        return DB::transaction(function () use ($listing): BrokerListing {
            $product = Product::query()->whereKey($listing->product_id)->lockForUpdate()->firstOrFail();
            $locked = BrokerListing::query()->whereKey($listing->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== BrokerListingStatus::AwaitingApproval) {
                throw ValidationException::withMessages(['listing' => 'This request is not waiting for approval.']);
            }

            // The place is taken now, not when the request was made. Approvals of one
            // product take turns on the product's lock, so the limit cannot be passed.
            if ($this->positionsUsed($product) >= $this->limitFor($product)) {
                throw ValidationException::withMessages(['listing' => 'This product has no free broker place. End another broker’s place or raise the limit first.']);
            }

            $locked->status = BrokerListingStatus::Active;
            $locked->save();

            return $locked;
        });
    }

    /**
     * After a supplier changes a product's broker terms: tells every broker whose
     * listing no longer matches, and records the change. Their listings stop
     * selling until they accept (or reprice); nothing is removed.
     *
     * @param  array<string, mixed>  $before
     */
    public function termsChanged(Product $product, array $before, ?User $actor): void
    {
        AdminAction::record($actor, 'broker_terms_changed', null, [
            'before' => $before,
            'after' => $product->only(array_keys($before)),
        ], $product);

        BrokerListing::query()
            ->where('product_id', $product->id)
            ->whereIn('status', BrokerListingStatus::live())
            ->with('broker')
            ->get()
            ->filter(fn (BrokerListing $listing): bool => $this->pricing->termsNeedAcceptance($listing, $product))
            ->each(function (BrokerListing $listing) use ($product): void {
                $broker = $listing->broker;

                DB::afterCommit(fn () => $broker?->notify(new AppNotice(
                    'applications',
                    "New earning terms for {$product->name}",
                    'The supplier changed how you earn on this product. Review and accept the new terms to keep selling it.',
                    '/broker/dashboard?section=products',
                )));
            });
    }

    /**
     * What a broker earns on a product, for showing before they choose it.
     *
     * @return array{model: string, percent: float|null, price: float, earningPerUnit: float|null, maxEarningPerUnit: float|null}
     */
    public function preview(Product $product, ?BrokerApplication $application = null): array
    {
        $model = $this->pricing->earningModel($product);
        $price = (float) $product->price;

        if ($model === BrokerEarningModel::Commission) {
            $percent = $product->broker_earning_percent === null ? null : (float) $product->broker_earning_percent;

            return ['model' => 'commission', 'percent' => $percent, 'price' => $price,
                'earningPerUnit' => $percent === null ? null : round($price * $percent / 100, 2), 'maxEarningPerUnit' => null];
        }

        $max = $application === null
            ? min($this->pricing->platformMarkupCap(), $product->broker_earning_percent === null ? 100.0 : (float) $product->broker_earning_percent)
            : $this->pricing->effectiveMaxMarkup($application, $product);

        return ['model' => 'markup', 'percent' => $max, 'price' => $price, 'earningPerUnit' => null, 'maxEarningPerUnit' => round($price * $max / 100, 2)];
    }

    /**
     * The columns that record the terms a listing runs on.
     *
     * @return array{earning_model: string, markup_percent: string, listing_price: string, commission_percent: string|null}
     *
     * @throws ValidationException
     */
    private function terms(Product $product, BrokerApplication $application, ?float $markupPercent): array
    {
        if ($this->pricing->earningModel($product) === BrokerEarningModel::Commission) {
            $percent = $product->broker_earning_percent === null ? null : (float) $product->broker_earning_percent;
            $this->pricing->validateProductTerms(BrokerEarningModel::Commission, $percent);

            return [
                'earning_model' => BrokerEarningModel::Commission->value,
                'markup_percent' => '0.00',
                // Sold at the supplier's own price; a commission never raises it.
                'listing_price' => number_format((float) $product->price, 2, '.', ''),
                'commission_percent' => number_format((float) $percent, 2, '.', ''),
            ];
        }

        if ($markupPercent === null) {
            throw ValidationException::withMessages(['markup_percent' => 'Choose your markup.']);
        }

        $this->pricing->validateMarkupForApplication($application, $markupPercent, $product);

        return [
            'earning_model' => BrokerEarningModel::Markup->value,
            'markup_percent' => number_format($markupPercent, 2, '.', ''),
            'listing_price' => $this->pricing->calculateListingPrice((string) $product->price, $markupPercent),
            'commission_percent' => null,
        ];
    }
}
