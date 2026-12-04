<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\SupplierApplicationStatus;
use App\Models\DocumentReview;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationDocument;
use App\Models\SupplierApplicationEvent;
use App\Models\User;
use App\Services\BrokerOnboardingService;
use App\Services\SupplierApplicationService;
use App\Support\AdminCentre\Section;
use App\Support\SupplierDocuments;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Supplier and broker applications in one queue, each decided through its
 * own service. Papers are opened through the private document route.
 *
 * @extends Section<SupplierApplication>
 */
class VerificationSection extends Section
{
    public function viewers(): array
    {
        return ['operations'];
    }

    public function title(): string
    {
        return 'Verification';
    }

    public function description(): string
    {
        return 'Supplier and broker applications, their papers and decisions.';
    }

    public function empty(): string
    {
        return 'No applications waiting. Sent applications appear here.';
    }

    protected function query(Request $request): Builder
    {
        return SupplierApplication::query()->with('user:id,name,email')
            ->where('status', '!=', SupplierApplicationStatus::Draft)
            ->orderByRaw("case status when 'submitted' then 0 when 'changes_requested' then 1 else 2 end")
            ->latest('submitted_at');
    }

    public function columns(): array
    {
        return [self::col('reference', 'Reference'), self::col('kind', 'Kind'), self::col('name', 'Shop or broker name'),
            self::col('applicant', 'Applicant'), self::col('status', 'Status', 'status'), self::col('submitted', 'Sent', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'reference' => $record->reference,
            'kind' => $record->kind === SupplierApplication::KIND_BROKER ? 'Broker' : 'Supplier',
            'name' => $record->shop_name ?? '—',
            'applicant' => $record->user->name,
            'status' => $record->status->value,
            'submitted' => self::isoDate($record->submitted_at),
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'status', 'label' => 'Status', 'options' => self::options(['submitted' => 'Waiting', 'changes_requested' => 'Changes asked', 'approved' => 'Approved', 'rejected' => 'Not approved'])],
            ['id' => 'kind', 'label' => 'Kind', 'options' => self::options(['supplier' => 'Supplier', 'broker' => 'Broker'])],
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn ($q) => $q->where('reference', 'like', "%{$term}%")->orWhere('shop_name', 'like', "%{$term}%")
            ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$term}%")));
    }

    protected function filter(Builder $query, array $chosen): void
    {
        foreach (['status', 'kind'] as $key) {
            if (isset($chosen[$key])) {
                $query->where($key, $chosen[$key]);
            }
        }
    }

    public function summary(User $viewer): array
    {
        $q = fn () => SupplierApplication::query()->where('status', SupplierApplicationStatus::Submitted);

        return [
            ['label' => 'Supplier applications waiting', 'value' => $q()->where('kind', 'supplier')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Broker applications waiting', 'value' => $q()->where('kind', 'broker')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Approved in 30 days', 'value' => SupplierApplication::query()->where('status', SupplierApplicationStatus::Approved)->where('decided_at', '>=', now()->subDays(30))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return SupplierApplication::query()->with(['user', 'documents', 'events.actor'])->where('status', '!=', SupplierApplicationStatus::Draft)->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $reviews = DocumentReview::query()->with('reviewer:id,name')
            ->whereIn('supplier_application_document_id', $record->documents->pluck('id'))->latest('id')->get();

        return [
            'title' => $record->shop_name ?? $record->reference,
            'subtitle' => ($record->kind === SupplierApplication::KIND_BROKER ? 'Broker' : 'Supplier').' application '.$record->reference.' · '.$record->user->name,
            'status' => $record->status->value,
            'facts' => [
                ['Applicant', $record->user->name, 'text'],
                ['Phone', $record->business_phone ?? '—', 'text'],
                ['Location', trim(implode(', ', array_filter([$record->town, $record->district]))) ?: '—', 'text'],
                ['Category', $record->category ?? '—', 'text'],
                ['ID type', $record->id_type ?? '—', 'text'],
                ['Sent', self::isoDate($record->submitted_at), 'date'],
                ['Decision note', $record->review_note ?? '—', 'text'],
            ],
            'links' => $record->kind === SupplierApplication::KIND_SUPPLIER
                ? [['label' => 'Open the full application', 'href' => '/admin/supplier-applications/'.$record->id]]
                : [],
            'tables' => [[
                'title' => 'Papers',
                'columns' => [self::col('type', 'Paper'), self::col('name', 'File'), self::col('check', 'Last check', 'status')],
                'rows' => $record->documents->map(fn (SupplierApplicationDocument $d): array => [
                    'id' => (string) $d->id,
                    'type' => SupplierDocuments::TYPES[$d->type]['label'] ?? $d->type,
                    'name' => $d->original_name,
                    'check' => $reviews->firstWhere('supplier_application_document_id', $d->id)->result ?? 'not_checked',
                    'href' => '/admin/supplier-applications/'.$record->id.'/documents/'.$d->id,
                ])->values()->all(),
            ]],
            'timeline' => $record->events->map(fn (SupplierApplicationEvent $e): array => [
                'at' => self::isoDate($e->created_at), 'text' => ucfirst(str_replace('_', ' ', $e->type)),
                'by' => $e->actor->name ?? 'Applicant', 'from' => $e->from_status, 'to' => $e->to_status, 'note' => $e->note,
            ])->values()->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations')) {
            return [];
        }

        $actions = [];

        if ($record->status === SupplierApplicationStatus::Submitted) {
            $actions[] = self::action('approve', $record->kind === SupplierApplication::KIND_BROKER ? 'Approve broker' : 'Approve supplier', false, [self::field('note', 'Note to the applicant (optional)', 'textarea', null, false)]);
            $actions[] = self::action('request_changes', 'Ask for changes');
            $actions[] = self::action('reject', 'Do not approve', true, [], true);
        }

        if ($record->documents->isNotEmpty()) {
            $actions[] = self::action('review_document', 'Record a paper check', false, [
                self::field('document', 'Paper', 'select', array_values($record->documents->map(fn (SupplierApplicationDocument $d): array => ['value' => (string) $d->id, 'label' => (string) (SupplierDocuments::TYPES[$d->type]['label'] ?? $d->type)])->all())),
                self::field('result', 'Result', 'select', self::options(['accepted' => 'Accepted', 'unclear' => 'Unclear', 'rejected' => 'Rejected'])),
                self::field('note', 'Note (needed unless accepted)', 'textarea', null, false),
                self::field('expires_on', 'Paper expires on (optional)', 'date', null, false),
            ]);
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        $service = app(SupplierApplicationService::class);

        switch ($action) {
            case 'approve':
                $service->approve($record, $actor, trim((string) ($input['note'] ?? '')) ?: null);

                return 'Application approved.';
            case 'request_changes':
                $service->requestChanges($record, $actor, self::reason($input));

                return 'Changes asked for.';
            case 'reject':
                $service->reject($record, $actor, self::reason($input));

                return 'Application not approved.';
            case 'review_document':
                $document = $record->documents->firstWhere('id', (int) ($input['document'] ?? 0));
                if (! $document instanceof SupplierApplicationDocument) {
                    throw ValidationException::withMessages(['document' => 'Choose a paper.']);
                }
                $expires = trim((string) ($input['expires_on'] ?? ''));
                app(BrokerOnboardingService::class)->reviewDocument($document, $actor, (string) ($input['result'] ?? ''), trim((string) ($input['note'] ?? '')) ?: null, $expires === '' ? null : $expires);

                return 'Check recorded.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
