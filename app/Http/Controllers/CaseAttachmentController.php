<?php

namespace App\Http\Controllers;

use App\Models\CaseAttachment;
use App\Models\ContentReport;
use App\Models\SupportCase;
use App\Models\SupportCaseReply;
use App\Models\User;
use App\Services\CaseAttachmentService;
use App\Services\ModerationService;
use App\Services\SupportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Serves a private evidence file, only to the people allowed to read the record it belongs to. */
class CaseAttachmentController extends Controller
{
    public function show(Request $request, CaseAttachment $attachment): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $this->mayRead($user, $attachment), 404);
        abort_unless(Storage::disk(CaseAttachmentService::disk())->exists($attachment->path), 404);

        return Storage::disk(CaseAttachmentService::disk())->download($attachment->path, $attachment->original_name, [
            'Content-Type' => $attachment->mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    private function mayRead(User $user, CaseAttachment $attachment): bool
    {
        $owner = $attachment->owner();

        return match (true) {
            $owner instanceof SupportCase => $user->can('view', $owner),
            // A file on a reply is shown to the customer only when the reply is not an internal note.
            $owner instanceof SupportCaseReply => $user->can('view', $owner->supportCase) && (! $owner->is_internal || SupportService::isAgent($user)),
            $owner instanceof ContentReport => $owner->reporter_id === $user->id || ModerationService::isReviewer($user),
            default => false,
        };
    }
}
