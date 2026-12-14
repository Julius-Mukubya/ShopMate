<?php

namespace App\Http\Controllers;

use App\Models\ContentReport;
use App\Models\User;
use App\Services\CaseAttachmentService;
use App\Services\ModerationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** Reports from users: about content, or about a problem with the platform. */
class ReportController extends Controller
{
    /** The person's own reports and the form for a new problem. */
    public function index(Request $request): Response
    {
        $user = $this->user($request);

        return Inertia::render('reports/index', [
            'reports' => ContentReport::query()->where('reporter_id', $user->id)->latest('id')->paginate(15)->withQueryString()
                ->through(fn (ContentReport $report): array => $this->row($report)),
            'reasons' => collect(ModerationService::PLATFORM_REASONS)->map(fn (string $label, string $id): array => ['id' => $id, 'label' => $label])->values(),
            'limits' => ['files' => CaseAttachmentService::MAX_FILES, 'megabytes' => CaseAttachmentService::MAX_KILOBYTES / 1024],
        ]);
    }

    public function show(Request $request, ContentReport $report): Response
    {
        $user = $this->user($request);
        abort_unless($report->reporter_id === $user->id, 404);
        $report->load(['attachments', 'events' => fn ($q) => $q->where('kind', '!=', 'note')->where('kind', '!=', 'assignment')->with('user:id,name,role')]);

        return Inertia::render('reports/show', [
            'report' => $this->row($report) + [
                'details' => $report->details,
                'pageUrl' => $report->page_url,
                'resolution' => $report->resolution_note,
                'attachments' => $report->attachments->map(fn ($file): array => ['id' => $file->id, 'name' => $file->original_name, 'size' => $file->size, 'url' => '/attachments/'.$file->id])->values(),
                // The history the reporter may see. Staff notes and who was given the report stay internal.
                'history' => $report->events->map(fn ($event): array => [
                    'id' => $event->id,
                    'kind' => $event->kind,
                    'text' => match ($event->kind) {
                        'created' => 'Report received',
                        default => (string) $event->body,
                    },
                    'at' => $event->created_at->toIso8601String(),
                ])->values(),
            ],
        ]);
    }

    public function store(Request $request, ModerationService $moderation): RedirectResponse
    {
        $user = $this->user($request);
        $validated = $request->validate([
            'subject_type' => ['required', Rule::in([...array_keys(ModerationService::SUBJECTS), 'platform'])],
            'subject_id' => ['required_unless:subject_type,platform', 'nullable', 'integer', 'min:0'],
            'reason' => ['required', Rule::in(array_unique([...array_keys(ModerationService::REASONS), ...array_keys(ModerationService::PLATFORM_REASONS)]))],
            'details' => ['nullable', 'string', 'max:2000'],
            'page_url' => ['nullable', 'string', 'max:500'],
        ] + CaseAttachmentService::rules());

        $report = $moderation->report(
            $user,
            $validated['subject_type'],
            (int) ($validated['subject_id'] ?? 0),
            $validated['reason'],
            $validated['details'] ?? null,
            $request->file('attachments', []),
            $validated['page_url'] ?? null,
        );

        if ($validated['subject_type'] === 'platform') {
            return to_route('reports.show', $report)->with('success', 'Thank you. Your report '.$report->reference.' was received.');
        }

        return back()->with('success', 'Thank you. Our team will look at your report.');
    }

    /** @return array<string, mixed> */
    private function row(ContentReport $report): array
    {
        return [
            'id' => $report->id,
            'reference' => $report->reference,
            'about' => $report->isPlatform() ? 'The Aire platform' : ucfirst($report->subject_type),
            'reason' => ($report->isPlatform() ? ModerationService::PLATFORM_REASONS : ModerationService::REASONS)[$report->reason] ?? $report->reason,
            'status' => $report->status,
            'statusLabel' => ModerationService::STATUS_LABELS[$report->status] ?? $report->status,
            'createdAt' => $report->created_at?->toIso8601String(),
        ];
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
