<?php

namespace App\Http\Controllers;

use App\Enums\OfferStatus;
use App\Models\ProductImage;
use App\Models\RequestOffer;
use App\Models\RequestOfferImage;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Photos of sourced offers and of products made for one request. They are stored off the public web, and are
 * handed out here only to the people involved in the request and to staff, so a guessed address shows nothing.
 */
class PrivateMediaController extends Controller
{
    public function offerImage(Request $request, RequestOfferImage $image): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $this->mayView($user, $image->offer), 404);

        return $this->send($image->disk, $request->query('size') === 'thumb' ? $image->thumbnail_path : $image->path);
    }

    public function productImage(Request $request, ProductImage $image): StreamedResponse
    {
        $product = $image->product;
        $user = $request->user();

        // A public product's photos are public; a request-only product's are not.
        abort_unless($product->isRequestOnly() === false
            || ($user instanceof User && ($user->id === $product->seller_id || $user->isStaff()
                || ($product->requestOffer !== null && $this->mayView($user, $product->requestOffer)))), 404);

        return $this->send($image->disk, $request->query('size') === 'thumb' ? $image->thumbnail_path : $image->path);
    }

    /** The customer once the offer is visible to them, the trader and supplier on it, and staff. */
    private function mayView(User $user, RequestOffer $offer): bool
    {
        if ($user->isStaff() || $user->id === $offer->user_id || $user->id === $offer->supplier_id) {
            return true;
        }

        return $user->id === $offer->sourcingRequest->buyer_id
            && ! in_array($offer->status, [OfferStatus::AwaitingSupplier->value, OfferStatus::SupplierDeclined->value], true);
    }

    private function send(string $disk, string $path): StreamedResponse
    {
        abort_unless(Storage::disk($disk)->exists($path), 404);

        return Storage::disk($disk)->response($path, null, ['Cache-Control' => 'private, max-age=3600']);
    }
}
