<?php

namespace App\Services;

use App\Enums\OfferKind;
use App\Enums\OfferStatus;
use App\Enums\RequestStatus;
use App\Jobs\NotifyMatchingTraders;
use App\Models\CartItem;
use App\Models\RequestOffer;
use App\Models\SourcingRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\Catalog;
use App\Support\RequestRules;
use App\Support\Workspace;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Everything that changes a product request or an offer on it, in one place, so every rule is
 * enforced on the server whichever page or API asks.
 *
 * - A request always has photos, a category and a subcategory, and a customer can post only so
 *   many a day.
 * - Every change locks the request row first, so two people acting at once cannot both win.
 * - Expiry is enforced right here, wherever a request is touched. The scheduled tidy-up
 *   (`shopmate:expire-requests`) only records it sooner; nothing depends on the scheduler running.
 * - Choosing an offer and buying from it come with checkout and are not part of this service yet.
 */
class SourcingRequestService
{
    public function __construct(private readonly ProductImageService $images, private readonly RequestOfferService $offers) {}

    // ---- Requests --------------------------------------------------------------------------------------------------

    /**
     * @param  array{title: string, category: string, subcategory: string, description: string, quantity: int|string, budget_min: int|float|string, budget_max: int|float|string}  $data
     * @param  list<UploadedFile>  $photos
     */
    public function create(User $buyer, array $data, array $photos): SourcingRequest
    {
        $this->assertCategory($data['category'], $data['subcategory']);
        $this->assertPhotoCount(count($photos));

        $stored = [];

        try {
            return DB::transaction(function () use ($buyer, $data, $photos, &$stored): SourcingRequest {
                // One customer's requests are counted under a lock on their account, so two taps cannot slip past the limit.
                User::query()->whereKey($buyer->id)->lockForUpdate()->firstOrFail();

                $limit = RequestRules::dailyLimit();

                if (SourcingRequest::query()->where('buyer_id', $buyer->id)->where('created_at', '>=', now()->subDay())->count() >= $limit) {
                    throw ValidationException::withMessages(['title' => "You can post up to {$limit} requests a day. Please try again tomorrow."]);
                }

                $request = SourcingRequest::query()->create([
                    'buyer_id' => $buyer->id,
                    'title' => trim($data['title']),
                    'category' => $data['category'],
                    'subcategory' => $data['subcategory'],
                    'description' => trim($data['description']),
                    'quantity' => (int) $data['quantity'],
                    'budget_min' => $data['budget_min'],
                    'budget_max' => $data['budget_max'],
                    'status' => RequestStatus::Open->value,
                    'expires_at' => now()->addDays(RequestRules::expiryDays()),
                ]);

                foreach ($photos as $position => $file) {
                    $stored[] = $info = $this->storePhoto($file, $request->id);
                    $request->images()->create([...$info, 'position' => $position]);
                }

                // Every trader the request is relevant to is told, in queued batches, once the request is saved.
                DB::afterCommit(fn () => NotifyMatchingTraders::dispatch($request->id, 'new'));

                return $request;
            });
        } catch (Throwable $exception) {
            $this->discard($stored);

            throw $exception;
        }
    }

    /**
     * Changes a request. A change to what is wanted (title, category, subcategory, quantity, the description
     * or the photos) is material: offers already sent can't be chosen until their traders confirm them again.
     * Nothing material changes while an offer is selected.
     *
     * @param  array{title: string, category: string, subcategory: string, description: string, quantity: int|string, budget_min: int|float|string, budget_max: int|float|string}  $data
     * @param  list<UploadedFile>  $newPhotos
     * @param  list<int>  $removeImageIds
     */
    public function update(SourcingRequest $request, User $buyer, array $data, array $newPhotos, array $removeImageIds): SourcingRequest
    {
        abort_unless($request->buyer_id === $buyer->id, 403);
        $this->assertCategory($data['category'], $data['subcategory']);

        $stored = [];
        $removed = [];

        try {
            $result = DB::transaction(function () use ($request, $data, $newPhotos, $removeImageIds, &$stored, &$removed): SourcingRequest {
                $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();
                $this->expireIfDue($locked);

                if (! in_array($locked->status, [...RequestStatus::live(), RequestStatus::OfferSelected->value], true)) {
                    throw ValidationException::withMessages(['request' => $this->closedMessage($locked)]);
                }

                $current = $locked->images()->get();
                $dropping = $current->whereIn('id', $removeImageIds);
                $remaining = $current->count() - $dropping->count() + count($newPhotos);
                $this->assertPhotoCount($remaining);

                $material = $locked->title !== trim($data['title'])
                    || $locked->category !== $data['category']
                    || $locked->subcategory !== $data['subcategory']
                    || (int) $locked->quantity !== (int) $data['quantity']
                    || $this->normalise((string) $locked->description) !== $this->normalise($data['description'])
                    || $dropping->isNotEmpty()
                    || $newPhotos !== [];

                if ($material && $locked->status === RequestStatus::OfferSelected->value) {
                    throw ValidationException::withMessages(['request' => 'An offer is selected for this request. Release the selection before changing what you are asking for.']);
                }

                $locked->fill([
                    'title' => trim($data['title']),
                    'category' => $data['category'],
                    'subcategory' => $data['subcategory'],
                    'description' => trim($data['description']),
                    'quantity' => (int) $data['quantity'],
                    'budget_min' => $data['budget_min'],
                    'budget_max' => $data['budget_max'],
                ]);

                $position = (int) $current->max('position');

                foreach ($newPhotos as $file) {
                    $stored[] = $info = $this->storePhoto($file, $locked->id);
                    $locked->images()->create([...$info, 'position' => ++$position]);
                }

                foreach ($dropping as $image) {
                    $removed[] = ['disk' => $image->disk, 'path' => $image->path, 'thumbnail_path' => $image->thumbnail_path];
                    $image->delete();
                }

                if ($material) {
                    $locked->material_edited_at = now();
                    $holders = $this->holdersOfLiveOffers($locked);

                    RequestOffer::query()->where('sourcing_request_id', $locked->id)->whereIn('status', OfferStatus::live())
                        ->update(['reconfirm_required_at' => now()]);

                    $this->notify($holders, $locked, 'Please confirm your offer again', "The customer changed what they are asking for in “{$locked->title}”. Check your offer and confirm it again so they can choose it.");
                }

                $locked->save();

                return $locked;
            });
        } catch (Throwable $exception) {
            $this->discard($stored);

            throw $exception;
        }

        // Files go only once the change is saved, so a failed change never loses a photo.
        $this->discard($removed);

        return $result;
    }

    public function cancel(SourcingRequest $request, User $buyer): SourcingRequest
    {
        abort_unless($request->buyer_id === $buyer->id, 403);

        $result = DB::transaction(function () use ($request): SourcingRequest {
            $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();
            $this->expireIfDue($locked);

            if (! in_array($locked->status, [...RequestStatus::live(), RequestStatus::OfferSelected->value], true)) {
                throw ValidationException::withMessages(['request' => $this->closedMessage($locked)]);
            }

            $holders = $this->holdersOfLiveOffers($locked);
            $this->endLiveOffers($locked, OfferStatus::Unsuccessful, 'request_cancelled');

            $locked->status = RequestStatus::Cancelled->value;
            $locked->closed_reason = 'customer';
            $locked->cancelled_at = now();
            $locked->save();

            $this->notify($holders, $locked, 'A request was cancelled', "The customer cancelled “{$locked->title}”.");

            return $locked;
        });

        // Cart lines made from this request's offers are cleared once the request is saved, never inside its lock.
        CartItem::query()->whereIn('request_offer_id', RequestOffer::query()->where('sourcing_request_id', $result->id)->select('id'))->delete();

        return $result;
    }

    /**
     * Staff take a request down for spam or abuse. Offers end, held choices are let go, carts are cleared, and the
     * customer and the traders who answered are told. It is recorded by the caller in the activity log.
     */
    public function moderate(SourcingRequest $request, User $staff, string $reason): SourcingRequest
    {
        abort_unless($staff->isStaff(), 403);

        $result = DB::transaction(function () use ($request, $reason): SourcingRequest {
            $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, [...RequestStatus::live(), RequestStatus::OfferSelected->value], true)) {
                throw ValidationException::withMessages(['request' => 'Only a request that is still open can be taken down.']);
            }

            $holders = $this->holdersOfLiveOffers($locked);
            $this->endLiveOffers($locked, OfferStatus::Unsuccessful, 'request_cancelled');
            $locked->fill(['status' => RequestStatus::Cancelled->value, 'closed_reason' => 'moderation', 'cancelled_at' => now()])->save();

            $this->notify([$locked->buyer_id], $locked, 'Your request was taken down', "“{$locked->title}” broke our rules and was removed. {$reason}");
            $this->notify($holders, $locked, 'A request was closed', "“{$locked->title}” was closed by our team.");

            return $locked;
        });

        CartItem::query()->whereIn('request_offer_id', RequestOffer::query()->where('sourcing_request_id', $result->id)->select('id'))->delete();

        return $result;
    }

    /** Gives an expired request another period. Offers that lapsed with it stay lapsed: traders send them again. */
    public function renew(SourcingRequest $request, User $buyer): SourcingRequest
    {
        abort_unless($request->buyer_id === $buyer->id, 403);

        return DB::transaction(function () use ($request): SourcingRequest {
            $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();
            $this->expireIfDue($locked);

            if ($locked->status !== RequestStatus::Expired->value) {
                throw ValidationException::withMessages(['request' => 'Only a request that has expired can be renewed.']);
            }

            $allowed = RequestRules::maxRenewals();

            if ($locked->renewed_count >= $allowed) {
                throw ValidationException::withMessages(['request' => $allowed === 0 ? 'Requests cannot be renewed.' : "A request can be renewed {$allowed} times. Please post a new one."]);
            }

            $locked->status = RequestStatus::Open->value;
            $locked->expires_at = now()->addDays(RequestRules::expiryDays());
            $locked->renewed_count++;
            $locked->save();

            $kind = 'renewed-'.$locked->renewed_count;
            DB::afterCommit(fn () => NotifyMatchingTraders::dispatch($locked->id, $kind));

            return $locked;
        });
    }

    /**
     * Records that a request's time ran out, if it did. Call with the row locked.
     * Waiting offers lapse with it and their traders are told.
     */
    public function expireIfDue(SourcingRequest $locked): bool
    {
        if (! $locked->isPastExpiry()) {
            return false;
        }

        $holders = $this->holdersOfLiveOffers($locked);
        $this->endLiveOffers($locked, OfferStatus::Expired, 'request_expired');

        $locked->status = RequestStatus::Expired->value;
        $locked->save();

        $this->notify($holders, $locked, 'A request expired', "“{$locked->title}” expired without a purchase.");

        return true;
    }

    /** The scheduled tidy-up: records every expiry that is due. Returns how many. */
    public function expireDue(): int
    {
        $count = 0;

        SourcingRequest::query()->whereIn('status', RequestStatus::live())->where('expires_at', '<=', now())->orderBy('id')->pluck('id')
            ->each(function (int $id) use (&$count): void {
                DB::transaction(function () use ($id, &$count): void {
                    $locked = SourcingRequest::query()->whereKey($id)->lockForUpdate()->first();

                    if ($locked !== null && $this->expireIfDue($locked)) {
                        $count++;
                    }
                });
            });

        return $count;
    }

    // ---- Offers ----------------------------------------------------------------------------------------------------

    public function mayOffer(User $user): bool
    {
        return ($user->canSell() || $user->canBroker()) && ! $user->isSuspended();
    }

    /**
     * A trader sends an offer: an existing product they may sell, or a product they will source. The whole check
     * runs under the request's lock, so stock, the request's state and the one-offer rule agree at one moment.
     *
     * @param  array<string, mixed>  $data
     * @param  list<UploadedFile>  $photos
     */
    public function submitOffer(SourcingRequest $request, User $trader, array $data, array $photos = []): RequestOffer
    {
        abort_unless($this->mayOffer($trader), 403);

        $stored = [];

        try {
            return DB::transaction(function () use ($request, $trader, $data, $photos, &$stored): RequestOffer {
                $locked = SourcingRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();
                $this->expireIfDue($locked);

                if (! $locked->acceptsOffers()) {
                    throw ValidationException::withMessages(['kind' => $this->closedMessage($locked, 'offers')]);
                }

                if ($locked->buyer_id === $trader->id) {
                    throw ValidationException::withMessages(['kind' => 'You cannot send an offer on your own request.']);
                }

                if (RequestOffer::query()->where('sourcing_request_id', $locked->id)->where('user_id', $trader->id)->whereIn('status', OfferStatus::live())->exists()) {
                    throw ValidationException::withMessages(['kind' => 'You already have an offer on this request. Change or withdraw it instead.']);
                }

                $attributes = $this->offers->prepare($locked, $trader, $data, $photos);

                $offer = RequestOffer::query()->create([
                    ...$attributes,
                    'sourcing_request_id' => $locked->id,
                    'user_id' => $trader->id,
                    'offerer_type' => $trader->canSell() ? 'seller' : 'broker',
                    'delivery_estimate' => $data['delivery_estimate'],
                    'notes' => $data['notes'] ?? null,
                    'active_slot' => 1,
                ]);

                $this->attachPhotos($offer, $locked, $photos, $stored);

                if ($offer->status === OfferStatus::AwaitingSupplier->value) {
                    $this->notify([(int) $offer->supplier_id], $locked, 'Please confirm a broker’s offer', "A broker you work with wants to offer a product for “{$locked->title}” that you would supply. Confirm availability, price and terms so the customer can see it.");
                } else {
                    if ($locked->status === RequestStatus::Open->value) {
                        $locked->status = RequestStatus::OffersReceived->value;
                        $locked->save();
                    }

                    $this->notify([$locked->buyer_id], $locked, 'You have a new offer', "A new offer arrived for “{$locked->title}”. Compare it with the others.");
                }

                return $offer;
            });
        } catch (UniqueConstraintViolationException) {
            $this->discard($stored);

            // A second tap at the same moment: the database allows one live offer per trader and request.
            throw ValidationException::withMessages(['kind' => 'You already have an offer on this request. Change or withdraw it instead.']);
        } catch (Throwable $exception) {
            $this->discard($stored);

            throw $exception;
        }
    }

    /**
     * The trader changes a waiting offer. A broker's sourced offer goes back to its supplier for confirmation, because
     * the terms the supplier agreed to are no longer the terms on the offer.
     *
     * @param  array<string, mixed>  $data
     * @param  list<UploadedFile>  $photos
     * @param  list<int>  $removeImageIds
     */
    public function updateOffer(RequestOffer $offer, User $trader, array $data, array $photos = [], array $removeImageIds = []): RequestOffer
    {
        abort_unless($offer->user_id === $trader->id && $this->mayOffer($trader), 403);

        $stored = [];
        $removed = [];

        try {
            $result = DB::transaction(function () use ($offer, $trader, $data, $photos, $removeImageIds, &$stored, &$removed): RequestOffer {
                [$request, $locked] = $this->lockOffer($offer);

                $kept = $locked->images()->whereNotIn('id', $removeImageIds)->count();
                $attributes = $this->offers->prepare($request, $trader, [...$data, 'kind' => $locked->kind, ...($locked->kind === 'existing' ? ['product_id' => $locked->product_id, 'product_variant_id' => $locked->product_variant_id] : [])], $photos, $kept);

                // Where the offer is in its confirmation stays as it was, unless a broker's terms changed.
                $resend = $locked->kind === 'sourced' && $locked->supplier_id !== null && $attributes['supplier_status'] === 'pending';
                unset($attributes['kind']);

                if (! $resend) {
                    unset($attributes['status'], $attributes['supplier_status'], $attributes['supplier_terms']);
                }

                $locked->fill([
                    ...$attributes,
                    'delivery_estimate' => $data['delivery_estimate'],
                    'notes' => $data['notes'] ?? null,
                    'reconfirm_required_at' => null,
                    'supplier_confirmed_at' => $resend ? null : $locked->supplier_confirmed_at,
                ])->save();

                foreach ($locked->images()->whereIn('id', $removeImageIds)->get() as $image) {
                    $removed[] = ['disk' => $image->disk, 'path' => $image->path, 'thumbnail_path' => $image->thumbnail_path];
                    $image->delete();
                }

                $this->attachPhotos($locked, $request, $photos, $stored, $kept);

                if ($resend) {
                    $this->notify([(int) $locked->supplier_id], $request, 'Please confirm a broker’s offer again', "A broker changed their offer for “{$request->title}”. Check it and confirm it again.");
                } elseif ($locked->status === OfferStatus::Pending->value) {
                    $this->notify([$request->buyer_id], $request, 'An offer was updated', "An offer on “{$request->title}” was changed. Have another look.");
                }

                return $locked;
            });
        } catch (Throwable $exception) {
            $this->discard($stored);

            throw $exception;
        }

        $this->discard($removed);

        return $result;
    }

    /**
     * The trader confirms an offer as it is, after the request was changed. An existing product is checked against
     * the new quantity and today's stock; a sourced one against what its supplier confirmed.
     */
    public function reconfirmOffer(RequestOffer $offer, User $trader): RequestOffer
    {
        abort_unless($offer->user_id === $trader->id && $this->mayOffer($trader), 403);

        return DB::transaction(function () use ($offer, $trader): RequestOffer {
            [$request, $locked] = $this->lockOffer($offer);

            $locked->fill([...$this->offers->revalidate($request, $locked, $trader), 'reconfirm_required_at' => null])->save();

            if ($locked->status === OfferStatus::AwaitingSupplier->value) {
                $this->notify([(int) $locked->supplier_id], $request, 'Please confirm a broker’s offer again', "The customer changed “{$request->title}”. Check the quantity and confirm the offer again.");
            }

            return $locked;
        });
    }

    /**
     * The supplier named on a broker's sourced offer confirms it. Until they do, the customer cannot see it.
     *
     * @param  array<string, mixed>  $input
     */
    public function confirmBySupplier(RequestOffer $offer, User $supplier, array $input): RequestOffer
    {
        return $this->answerAsSupplier($offer, $supplier, function (SourcingRequest $request, RequestOffer $locked) use ($supplier, $input): void {
            $locked->fill($this->offers->confirmation($request, $locked, $supplier, $input))->save();

            if ($request->status === RequestStatus::Open->value) {
                $request->status = RequestStatus::OffersReceived->value;
                $request->save();
            }

            $this->notify([$locked->user_id], $request, 'Your offer was confirmed', "The supplier confirmed your offer for “{$request->title}”. The customer can now see it.");
            $this->notify([$request->buyer_id], $request, 'You have a new offer', "A new offer arrived for “{$request->title}”. Compare it with the others.");
        });
    }

    /** The supplier declines; the broker is told and the offer ends. */
    public function declineBySupplier(RequestOffer $offer, User $supplier): RequestOffer
    {
        return $this->answerAsSupplier($offer, $supplier, function (SourcingRequest $request, RequestOffer $locked): void {
            $locked->fill(['status' => OfferStatus::SupplierDeclined->value, 'supplier_status' => 'declined', 'active_slot' => null])->save();

            $this->notify([$locked->user_id], $request, 'A supplier declined your offer', "The supplier did not confirm your offer for “{$request->title}”. You can send another offer.");
        });
    }

    private function answerAsSupplier(RequestOffer $offer, User $supplier, callable $apply): RequestOffer
    {
        abort_unless($offer->supplier_id === $supplier->id && $supplier->canSell() && ! $supplier->isSuspended(), 403);

        return DB::transaction(function () use ($offer, $apply): RequestOffer {
            [$request, $locked] = $this->lockOffer($offer);

            if ($locked->status !== OfferStatus::AwaitingSupplier->value || $locked->supplier_status !== 'pending') {
                throw ValidationException::withMessages(['offer' => 'This offer is not waiting for you.']);
            }

            $apply($request, $locked);

            return $locked;
        });
    }

    public function withdrawOffer(RequestOffer $offer, User $trader): RequestOffer
    {
        abort_unless($offer->user_id === $trader->id, 403);

        return DB::transaction(function () use ($offer): RequestOffer {
            [$request, $locked] = $this->lockOffer($offer);

            $locked->status = OfferStatus::Withdrawn->value;
            $locked->active_slot = null;
            $locked->withdrawn_at = now();
            $locked->save();

            if ($locked->supplier_status !== 'pending' || $locked->supplier_id === null) {
                $this->notify([$request->buyer_id], $request, 'An offer was withdrawn', "A trader withdrew their offer on “{$request->title}”.");
            }

            if ($request->status === RequestStatus::OffersReceived->value
                && ! RequestOffer::query()->where('sourcing_request_id', $request->id)->whereIn('status', OfferStatus::counted())->exists()) {
                $request->status = RequestStatus::Open->value;
                $request->save();
            }

            return $locked;
        });
    }

    /**
     * The offer and its request, both locked, and both still open to change.
     *
     * @return array{0: SourcingRequest, 1: RequestOffer}
     */
    private function lockOffer(RequestOffer $offer): array
    {
        // The request first, then its offer: every path takes the locks in this order.
        $request = SourcingRequest::query()->whereKey($offer->sourcing_request_id)->lockForUpdate()->firstOrFail();
        $locked = RequestOffer::query()->whereKey($offer->id)->lockForUpdate()->firstOrFail();
        $this->expireIfDue($request);

        if (! in_array($locked->status, OfferStatus::live(), true)) {
            throw ValidationException::withMessages(['offer' => 'This offer can no longer be changed.']);
        }

        if (! $request->acceptsOffers()) {
            throw ValidationException::withMessages(['offer' => $this->closedMessage($request, 'offers')]);
        }

        return [$request, $locked];
    }

    // ---- What each person may see ----------------------------------------------------------------------------------

    /**
     * Sealed bidding. The customer sees every offer on their own request that is ready to be seen (a broker's sourced
     * offer is held back until its supplier confirms it). A trader sees only their own offer and how many offers there
     * are. Anyone else, signed in or not, sees only how many. This is decided here, on the server; nothing else is sent
     * to the page. Staff read offers in the admin centre, where it is logged.
     *
     * A supplier named on a broker's offer also receives it, as something to confirm; that is not a competing offer.
     *
     * @return array{viewer: 'owner'|'trader'|'public', count: int, offers: array<int, array<string, mixed>>, confirmations: array<int, array<string, mixed>>}
     */
    public function offersFor(SourcingRequest $request, ?User $viewer): array
    {
        $count = RequestOffer::query()->where('sourcing_request_id', $request->id)->whereIn('status', OfferStatus::counted())->count();
        $owner = $viewer !== null && $viewer->id === $request->buyer_id;
        $base = RequestOffer::query()->where('sourcing_request_id', $request->id)->with(['user:id,name', 'user.sellerProfile:id,user_id,business_name', 'user.brokerProfile:id,user_id,display_name', 'images', 'supplier:id,name', 'product:id,slug']);

        if ($owner) {
            $offers = $base->whereNotIn('status', [OfferStatus::AwaitingSupplier->value, OfferStatus::SupplierDeclined->value])->orderBy('id')->get();
        } elseif ($viewer !== null) {
            $offers = $base->where('user_id', $viewer->id)->orderBy('id')->get();
        } else {
            $offers = collect();
        }

        $confirmations = $viewer === null || $owner ? collect() : RequestOffer::query()->where('sourcing_request_id', $request->id)
            ->where('supplier_id', $viewer->id)->where('user_id', '!=', $viewer->id)
            // Waiting for the supplier's yes, or chosen by the customer and waiting for the supplier's stock.
            ->where(fn ($query) => $query->where('status', OfferStatus::AwaitingSupplier->value)
                ->orWhere(fn ($chosen) => $chosen->where('status', OfferStatus::Selected->value)->whereNull('availability_confirmed_at')))
            ->with(['user:id,name', 'images'])->orderBy('id')->get();

        return [
            'viewer' => $owner ? 'owner' : ($offers->isNotEmpty() ? 'trader' : 'public'),
            'count' => $count,
            'offers' => $offers->map(fn (RequestOffer $offer): array => $this->offerView($offer, $viewer, $owner, $request))->values()->all(),
            'confirmations' => $confirmations->map(fn (RequestOffer $offer): array => [...$this->offerView($offer, $viewer, false), 'brokerName' => $offer->user->name])->values()->all(),
        ];
    }

    /** @return array<string, mixed> */
    private function offerView(RequestOffer $offer, ?User $viewer, bool $owner, ?SourcingRequest $request = null): array
    {
        $mine = $viewer !== null && $offer->user_id === $viewer->id;
        $kind = OfferKind::tryFrom($offer->kind) ?? OfferKind::Legacy;
        $images = [];

        if ($offer->kind === OfferKind::Sourced->value) {
            foreach ($offer->images as $image) {
                $images[] = ['url' => $image->url(), 'thumb' => $image->thumbnailUrl()];
            }
        } else {
            foreach ((array) ($offer->snapshot['images'] ?? []) as $url) {
                $images[] = ['url' => (string) $url, 'thumb' => (string) $url];
            }
        }

        $rating = null;
        $reviews = 0;

        // Only real reviews of a real product; a sourced product has none, so nothing is shown for it.
        if ($offer->product_id !== null && $offer->kind === OfferKind::Existing->value) {
            $row = DB::table('product_reviews')->where('product_id', $offer->product_id)->where('status', 'published')
                ->selectRaw('count(*) as total, avg(rating) as average')->first();
            $reviews = (int) ($row->total ?? 0);
            $rating = $reviews > 0 ? round((float) $row->average, 1) : null;
        }

        $total = round((float) $offer->unit_price * (int) $offer->quantity, 2);
        $budgetMax = $request !== null && (float) $request->budget_max > 0 ? (float) $request->budget_max : null;
        $held = $offer->status === OfferStatus::Selected->value;
        $awaitingStock = $held && $offer->kind === OfferKind::Sourced->value && $offer->availability_confirmed_at === null;

        return [
            'id' => $offer->id,
            'shopName' => $owner ? (data_get($offer->user, 'sellerProfile.business_name') ?? data_get($offer->user, 'brokerProfile.display_name') ?? $offer->user->name) : null,
            'rating' => $rating,
            'reviewCount' => $reviews,
            'total' => $total,
            'outsideBudget' => $budgetMax !== null && (float) $offer->unit_price > $budgetMax,
            'selected' => $held,
            'holdExpiresAt' => $held ? $offer->selection_expires_at?->toIso8601String() : null,
            'awaitingStock' => $awaitingStock,
            'readyToBuy' => $held && ! $awaitingStock,
            'canSelect' => $owner && $offer->status === OfferStatus::Pending->value && $offer->reconfirm_required_at === null && $offer->kind !== OfferKind::Legacy->value,
            // Who sent it is shown to the customer only; a trader sees their own offer.
            'sellerName' => $owner ? $offer->user->name : null,
            'offererType' => $offer->offerer_type,
            'kind' => $kind->value,
            'kindLabel' => $kind->label(),
            'name' => $offer->name,
            'description' => $offer->description,
            'specifications' => $offer->specifications ?? [],
            'quantity' => $offer->quantity,
            'unitPrice' => (float) $offer->unit_price,
            'deliveryEstimate' => $offer->delivery_estimate,
            'sourcingDays' => $offer->sourcing_days,
            'notes' => $offer->notes,
            'images' => $images,
            'productId' => $offer->product_id,
            'variant' => $offer->snapshot['variant'] ?? null,
            'status' => $offer->status,
            'statusLabel' => OfferStatus::tryFrom($offer->status)?->label() ?? Str::headline($offer->status),
            'needsReconfirmation' => $offer->reconfirm_required_at !== null && in_array($offer->status, OfferStatus::live(), true),
            'mine' => $mine,
            // Only the trader (and the supplier named on it) learn about the publication choice and supplier terms.
            'publication' => $mine ? $offer->publication : null,
            'supplierId' => $mine ? $offer->supplier_id : null,
            'supplierName' => $mine ? $offer->supplier?->name : null,
            'supplierStatus' => $mine ? $offer->supplier_status : null,
            'supplierTerms' => $mine ? $offer->supplier_terms : null,
        ];
    }

    // ---- Helpers ---------------------------------------------------------------------------------------------------

    private function assertCategory(string $category, string $subcategory): void
    {
        $match = collect(Catalog::categories())->firstWhere('id', $category);

        if ($match === null) {
            throw ValidationException::withMessages(['category' => 'Choose a category from the list.']);
        }

        if (! in_array($subcategory, $match['subcategories'], true)) {
            throw ValidationException::withMessages(['subcategory' => 'Choose a type from the list for this category.']);
        }
    }

    private function assertPhotoCount(int $count): void
    {
        $min = RequestRules::minPhotos();
        $max = RequestRules::maxPhotos();

        if ($count < $min) {
            throw ValidationException::withMessages(['photos' => $min === 1 ? 'Add at least one photo of the product you need.' : "Add at least {$min} photos of the product you need."]);
        }

        if ($count > $max) {
            throw ValidationException::withMessages(['photos' => "You can add up to {$max} photos."]);
        }
    }

    /** @return array{disk: string, path: string, thumbnail_path: string} */
    private function storePhoto(UploadedFile $file, int $requestId): array
    {
        try {
            return $this->images->storeRequestPhoto($file, $requestId);
        } catch (ValidationException $exception) {
            // The image service reports on "images"; on a request the field is "photos".
            throw ValidationException::withMessages(['photos' => (string) collect($exception->errors())->flatten()->first()]);
        }
    }

    /**
     * Stores a sourced offer's new photos and records them. Files already stored are collected so a failure can remove them.
     *
     * @param  list<UploadedFile>  $photos
     * @param  list<array{disk: string, path: string, thumbnail_path: string}>  $stored
     */
    private function attachPhotos(RequestOffer $offer, SourcingRequest $request, array $photos, array &$stored, int $from = 0): void
    {
        foreach ($photos as $index => $file) {
            try {
                $info = $this->images->storeOfferPhoto($file, $request->id);
            } catch (ValidationException $exception) {
                throw ValidationException::withMessages(['photos' => (string) collect($exception->errors())->flatten()->first()]);
            }

            $stored[] = $info;
            $offer->images()->create([...$info, 'position' => $from + $index]);
        }
    }

    /** @param  list<array{disk: string, path: string, thumbnail_path: string}>  $files */
    private function discard(array $files): void
    {
        foreach ($files as $file) {
            $this->images->deleteRequestPhoto($file['disk'], $file['path'], $file['thumbnail_path']);
        }
    }

    private function normalise(string $text): string
    {
        return mb_strtolower((string) preg_replace('/\s+/u', ' ', trim($text)));
    }

    private function closedMessage(SourcingRequest $request, string $what = 'changes'): string
    {
        return match ($request->effectiveStatus()) {
            RequestStatus::Cancelled->value => "This request was cancelled, so it no longer takes {$what}.",
            RequestStatus::Expired->value => "This request has expired, so it no longer takes {$what}.",
            RequestStatus::Completed->value, RequestStatus::OrderPlaced->value => "This request already has an order, so it no longer takes {$what}.",
            RequestStatus::OfferSelected->value => "An offer is selected for this request, so it no longer takes {$what}.",
            default => "This request is closed, so it no longer takes {$what}.",
        };
    }

    /** @return list<int> the traders with a live offer on it */
    private function holdersOfLiveOffers(SourcingRequest $request): array
    {
        $ids = [];

        foreach (RequestOffer::query()->where('sourcing_request_id', $request->id)->whereIn('status', [...OfferStatus::live(), OfferStatus::Selected->value])->pluck('user_id') as $id) {
            $ids[(int) $id] = (int) $id;
        }

        return array_values($ids);
    }

    private function endLiveOffers(SourcingRequest $request, OfferStatus $to, string $reason = 'request_closed'): void
    {
        RequestOffer::query()->where('sourcing_request_id', $request->id)->whereIn('status', [...OfferStatus::live(), OfferStatus::Selected->value])
            ->update(['status' => $to->value, 'active_slot' => null, 'selected_slot' => null, 'selection_expires_at' => null, 'ended_reason' => $reason]);
    }

    /**
     * Tells people about a request, once the surrounding change is saved. Preferences are respected by AppNotice.
     *
     * @param  list<int>  $userIds
     */
    public function notify(array $userIds, SourcingRequest $request, string $title, string $message, ?string $url = null): void
    {
        $userIds = array_values(array_unique($userIds));

        if ($userIds === []) {
            return;
        }

        DB::afterCommit(function () use ($userIds, $request, $title, $message, $url): void {
            // Unless told otherwise, a trader is taken to the request inside their own centre, and the customer to the public page.
            User::query()->whereIn('id', $userIds)->get()->each(fn (User $user) => $user->notify(new AppNotice(
                'requests', $title, $message, $url ?? Workspace::requestUrl($user, $request->id, $user->id === $request->buyer_id),
            )));
        });
    }
}
