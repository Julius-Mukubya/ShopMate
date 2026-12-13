<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\RequestWorkspaceService;
use App\Services\SourcingRequestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The customer's "My requests" page, and the lists a supplier or broker works from. */
class RequestWorkspaceController extends Controller
{
    public function __construct(
        private readonly RequestWorkspaceService $workspace,
        private readonly SourcingRequestService $requests,
    ) {}

    public function mine(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $data = $this->workspace->mine($user, (string) $request->query('group', 'active'), max(1, $request->integer('page', 1)));

        return Inertia::render('marketplace/my-requests', ['mine' => $data]);
    }

    /** One list at a time: the trader's open requests, offers, confirmations or request-only products. */
    public function trader(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $this->requests->mayOffer($user), 403);

        $page = max(1, $request->integer('page', 1));
        $search = (string) $request->query('search', '');

        return response()->json(match ((string) $request->query('section', 'relevant')) {
            'offers' => $this->workspace->offers($user, (string) $request->query('state', 'active'), $search, $page),
            'confirmations' => $this->workspace->confirmations($user, (string) $request->query('state', 'pending'), $page),
            'products' => $this->workspace->requestProducts($user, $page),
            default => $this->workspace->relevant($user, $search, (string) $request->query('category', ''), $page),
        });
    }
}
