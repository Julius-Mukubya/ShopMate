<?php

namespace App\Http\Controllers;

use App\Models\SupplierApplicationDocument;
use App\Models\User;
use App\Services\SupplierApplicationService;
use App\Services\SupplierDocumentStore;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** An applicant's own papers: add one, remove one, look at one. */
class SupplierDocumentController extends Controller
{
    public function store(Request $request, SupplierApplicationService $applications, SupplierDocumentStore $documents): RedirectResponse
    {
        $user = $this->user($request);
        $application = $applications->open($user);
        abort_unless($application !== null && $application->status->isEditable(), 403);

        $validated = $request->validate([
            'type' => ['required', 'string'],
            'file' => ['required', 'file', 'max:'.(int) config('onboarding.max_kilobytes', 8192)],
        ], [
            'file.max' => 'That file is too large. Keep it under '.round((int) config('onboarding.max_kilobytes', 8192) / 1024).' MB.',
            'file.uploaded' => 'The file could not be uploaded. It may be too large.',
        ]);

        $documents->store($application, $validated['type'], $request->file('file'));

        return back();
    }

    public function destroy(Request $request, SupplierApplicationDocument $document, SupplierDocumentStore $documents): RedirectResponse
    {
        $this->own($request, $document);
        abort_unless($document->application->status->isEditable(), 403);

        $documents->delete($document);

        return back();
    }

    public function show(Request $request, SupplierApplicationDocument $document, SupplierDocumentStore $documents): StreamedResponse
    {
        $this->own($request, $document);

        return $documents->respond($document);
    }

    private function own(Request $request, SupplierApplicationDocument $document): void
    {
        abort_unless($document->application->user_id === $this->user($request)->id, 404);
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
