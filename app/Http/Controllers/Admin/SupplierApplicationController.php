<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationDocument;
use App\Models\User;
use App\Services\SupplierApplicationService;
use App\Services\SupplierDocumentStore;
use App\Support\SupplierApplicationView;
use App\Support\SupplierDocuments;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * An administrator reviewing a supplier application: the answers, the
 * papers, and the decision with its reason.
 */
class SupplierApplicationController extends Controller
{
    public function __construct(private readonly SupplierApplicationService $applications) {}

    public function show(SupplierApplication $application): Response
    {
        return Inertia::render('admin/supplier-application', [
            'application' => SupplierApplicationView::forAdmin($application),
            'documentTypes' => collect(SupplierDocuments::TYPES)->map(fn (array $definition): string => $definition['label'])->all(),
        ]);
    }

    /** One paper. Looking at it is written to the application's history. */
    public function document(Request $request, SupplierApplication $application, SupplierApplicationDocument $document, SupplierDocumentStore $documents): StreamedResponse
    {
        abort_unless($document->supplier_application_id === $application->id, 404);
        $admin = $this->admin($request);

        // The page shows every paper at once; note it once per person per ten minutes.
        $recent = $application->events()
            ->where('type', 'document_viewed')
            ->where('actor_id', $admin->id)
            ->where('created_at', '>=', now()->subMinutes(10))
            ->where('meta->document_id', $document->id)
            ->exists();

        if (! $recent) {
            $this->applications->record($application, $admin, 'document_viewed', meta: [
                'document_id' => $document->id,
                'document' => SupplierDocuments::TYPES[$document->type]['label'] ?? $document->type,
            ]);
        }

        return $documents->respond($document);
    }

    public function approve(Request $request, SupplierApplication $application): RedirectResponse
    {
        $validated = $request->validate(['note' => ['nullable', 'string', 'max:1000']]);
        $this->applications->approve($application, $this->admin($request), $validated['note'] ?? null);

        return back()->with('success', "{$application->reference} approved. The applicant can now open the Supplier Centre.");
    }

    public function reject(Request $request, SupplierApplication $application): RedirectResponse
    {
        $validated = $request->validate(['note' => ['required', 'string', 'min:5', 'max:1000']], [
            'note.required' => 'Give the reason, so the applicant knows why.',
        ]);
        $this->applications->reject($application, $this->admin($request), $validated['note']);

        return back()->with('success', "{$application->reference} was not approved.");
    }

    public function requestChanges(Request $request, SupplierApplication $application): RedirectResponse
    {
        $validated = $request->validate(['note' => ['required', 'string', 'min:5', 'max:1000']], [
            'note.required' => 'Say what the applicant needs to fix or add.',
        ]);
        $this->applications->requestChanges($application, $this->admin($request), $validated['note']);

        return back()->with('success', "Asked the applicant to update {$application->reference}.");
    }

    /** Which papers are asked for. Super Admin only (see the route). */
    public function updateDocuments(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'documents' => ['required', 'array'],
            'documents.*' => ['in:required,optional,off'],
        ]);

        SupplierDocuments::save($validated['documents']);

        return back()->with('success', 'Verification documents updated.');
    }

    private function admin(Request $request): User
    {
        $admin = $request->user();
        abort_unless($admin instanceof User, 403);

        return $admin;
    }
}
