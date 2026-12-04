<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\AdminAction;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Every recorded staff action. Entries cannot be changed or deleted.
 *
 * @extends Section<AdminAction>
 */
class AuditSection extends Section
{
    public function __construct(private readonly bool $mine = false) {}

    public function viewers(): array
    {
        return $this->mine ? ['operations', 'support', 'finance'] : [];
    }

    public function title(): string
    {
        return $this->mine ? 'My Account' : 'Audit Logs';
    }

    public function description(): string
    {
        return $this->mine ? 'Your recent actions on the platform.' : 'Every recorded staff action, with who, what, why and when. Entries cannot be changed.';
    }

    public function empty(): string
    {
        return 'No actions recorded yet.';
    }

    protected function query(Request $request): Builder
    {
        $query = AdminAction::query()->with(['actor:id,name', 'target:id,name'])->latest('id');

        if ($this->mine) {
            $query->where('actor_id', $request->user()?->id);
        }

        return $query;
    }

    public function columns(): array
    {
        return [self::col('at', 'When', 'datetime'), self::col('by', 'By'), self::col('role', 'As'), self::col('action', 'Action'),
            self::col('target', 'Account'), self::col('reason', 'Reason')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'at' => self::isoDate($record->created_at),
            'by' => $record->actor->name ?? 'Console',
            'role' => ucfirst((string) ($record->actor_role ?? '—')),
            'action' => AdminAction::LABELS[$record->action] ?? str_replace('_', ' ', $record->action),
            'target' => $record->target->name ?? '—',
            'reason' => $record->reason ?? '—',
        ];
    }

    public function filters(): array
    {
        return [['id' => 'action', 'label' => 'Action', 'options' => self::options(AdminAction::LABELS)]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['action'])) {
            $query->where('action', $chosen['action']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn ($q) => $q->whereHas('actor', fn ($a) => $a->where('name', 'like', "%{$term}%"))
            ->orWhereHas('target', fn ($t) => $t->where('name', 'like', "%{$term}%"))
            ->orWhere('reason', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        $base = $this->mine ? AdminAction::query()->where('actor_id', $viewer->id) : AdminAction::query();

        return [
            ['label' => 'Actions recorded', 'value' => (clone $base)->count(), 'kind' => 'count'],
            ['label' => 'In the last 7 days', 'value' => (clone $base)->where('created_at', '>=', now()->subDays(7))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return $this->query(request())->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $row = $this->row($record);
        $facts = [['By', $row['by'], 'text'], ['As', $row['role'], 'text'], ['Account', $row['target'], 'text'], ['Reason', $row['reason'], 'text'],
            ['Record', $record->subject_type === null ? '—' : str_replace('_', ' ', $record->subject_type).' #'.$record->subject_id, 'text']];

        foreach ((array) $record->details as $key => $value) {
            $facts[] = [ucfirst(str_replace('_', ' ', (string) $key)), is_scalar($value) || $value === null ? (string) $value : json_encode($value, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), 'text'];
        }

        return ['title' => $row['action'], 'subtitle' => $row['at'], 'facts' => $facts];
    }
}
