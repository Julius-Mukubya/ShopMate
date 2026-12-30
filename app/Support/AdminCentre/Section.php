<?php

namespace App\Support\AdminCentre;

use App\Enums\UserRole;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

/**
 * One page of the Super Admin Centre and the staff workspaces, served from
 * the database. A section lists records (search, filters, pages), shows
 * one record, and runs the actions its service allows. The same section
 * serves every workspace; who may see and do what is decided here.
 *
 * @template TModel of Model
 */
abstract class Section
{
    public const PER_PAGE = 20;

    /**
     * Roles that may open this page. Superadmins may open every page.
     *
     * @return list<string>
     */
    public function viewers(): array
    {
        return ['superadmin'];
    }

    public function canView(User $user): bool
    {
        return $user->role === UserRole::Superadmin || in_array($user->role->value, $this->viewers(), true);
    }

    abstract public function title(): string;

    public function description(): string
    {
        return '';
    }

    /** What the empty list says. */
    public function empty(): string
    {
        return 'Nothing here yet.';
    }

    /** @return Builder<TModel>|null Null when the section builds its own list. */
    abstract protected function query(Request $request): ?Builder;

    /** @return list<array{id: string, header: string, kind: string}> */
    abstract public function columns(): array;

    /**
     * @param  TModel  $record
     * @return array<string, mixed> Must include 'id'.
     */
    abstract protected function row(Model $record): array;

    /** @return list<array{id: string, label: string, options: list<array{value: string, label: string}>}> */
    public function filters(): array
    {
        return [];
    }

    /** @param  Builder<TModel>  $query */
    protected function search(Builder $query, string $term): void {}

    /**
     * @param  Builder<TModel>  $query
     * @param  array<string, string>  $chosen
     */
    protected function filter(Builder $query, array $chosen): void {}

    /** @return list<array{label: string, value: int|float|string, kind: string, tone?: string}> */
    public function summary(User $viewer): array
    {
        return [];
    }

    /** @return list<array{label: string, kind: string, points: list<array{date: string, value: float}>}> */
    public function series(): array
    {
        return [];
    }

    /** @return LengthAwarePaginator<int, array<string, mixed>> */
    public function listing(Request $request): LengthAwarePaginator
    {
        $query = $this->query($request);

        if ($query === null) {
            return self::paginateArray([], $request);
        }

        $term = trim((string) $request->query('q', ''));

        if ($term !== '') {
            $this->search($query, $term);
        }

        $this->filter($query, $this->chosenFilters($request));

        $page = $query->paginate(self::PER_PAGE)->withQueryString();

        return $page->through(fn (Model $record): array => $this->row($record));
    }

    /** @return array<string, string> */
    protected function chosenFilters(Request $request): array
    {
        $raw = $request->query('filter', []);
        $chosen = [];

        foreach ($this->filters() as $filter) {
            $value = is_array($raw) ? ($raw[$filter['id']] ?? '') : '';

            if (is_string($value) && $value !== '' && in_array($value, array_column($filter['options'], 'value'), true)) {
                $chosen[$filter['id']] = $value;
            }
        }

        return $chosen;
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return LengthAwarePaginator<int, array<string, mixed>>
     */
    protected static function paginateArray(array $rows, Request $request): LengthAwarePaginator
    {
        $page = max(1, (int) $request->query('page', '1'));

        return new LengthAwarePaginator(
            array_slice($rows, ($page - 1) * self::PER_PAGE, self::PER_PAGE),
            count($rows),
            self::PER_PAGE,
            $page,
        );
    }

    /** Whether a row opens a record page of its own (rows may still link elsewhere). */
    public function hasRecords(): bool
    {
        return (new \ReflectionMethod($this, 'find'))->getDeclaringClass()->getName() !== self::class;
    }

    /** @return TModel|null */
    public function find(string $id): ?Model
    {
        return null;
    }

    /**
     * @param  TModel  $record
     * @return array<string, mixed>
     */
    public function detail(Model $record, User $viewer): array
    {
        return ['title' => (string) $record->getKey(), 'facts' => []];
    }

    /**
     * What the viewer may do with this record.
     *
     * @param  TModel  $record
     * @return list<array<string, mixed>>
     */
    public function actions(Model $record, User $viewer): array
    {
        return [];
    }

    /**
     * Runs one action. Returns what to tell the person.
     *
     * @param  TModel  $record
     * @param  array<string, mixed>  $input
     */
    public function act(Model $record, string $action, array $input, User $actor): string
    {
        throw ValidationException::withMessages(['action' => 'This action is not available.']);
    }

    /** @return array<string, mixed>|null A form for creating a record, or null. */
    public function creator(User $viewer): ?array
    {
        return null;
    }

    /** @param  array<string, mixed>  $input */
    public function create(array $input, User $actor): string
    {
        throw ValidationException::withMessages(['action' => 'Records can’t be created here.']);
    }

    /* ---------------------------------------------------------- helpers */

    /**
     * An action button description.
     *
     * @param  list<array<string, mixed>>  $fields
     * @return array<string, mixed>
     */
    protected static function action(string $id, string $label, bool $reason = true, array $fields = [], bool $danger = false, ?string $note = null): array
    {
        return ['id' => $id, 'label' => $label, 'reason' => $reason, 'fields' => $fields, 'danger' => $danger, 'note' => $note];
    }

    /**
     * @param  list<array{value: string, label: string}>|null  $options
     * @return array<string, mixed>
     */
    protected static function field(string $id, string $label, string $type = 'text', ?array $options = null, bool $required = true, ?string $value = null): array
    {
        return ['id' => $id, 'label' => $label, 'type' => $type, 'options' => $options, 'required' => $required, 'value' => $value];
    }

    /**
     * @param  array<string, string>  $map
     * @return list<array{value: string, label: string}>
     */
    protected static function options(array $map): array
    {
        $options = [];

        foreach ($map as $value => $label) {
            $options[] = ['value' => (string) $value, 'label' => $label];
        }

        return $options;
    }

    /** @param  array<string, mixed>  $input */
    protected static function reason(array $input, int $min = 5): string
    {
        $reason = trim((string) ($input['reason'] ?? ''));

        if (mb_strlen($reason) < $min) {
            throw ValidationException::withMessages(['reason' => 'Give a reason of at least '.$min.' characters.']);
        }

        return mb_substr($reason, 0, 1000);
    }

    /** @param  array<string, mixed>  $input */
    protected static function input(array $input, string $key, int $max = 1000): string
    {
        $value = trim((string) ($input[$key] ?? ''));

        if ($value === '') {
            throw ValidationException::withMessages([$key => 'This is needed.']);
        }

        return mb_substr($value, 0, $max);
    }

    protected static function isoDate(mixed $value): ?string
    {
        return $value instanceof CarbonInterface ? $value->toIso8601String() : (is_string($value) && $value !== '' ? $value : null);
    }

    /** @return array{id: string, header: string, kind: string} */
    protected static function col(string $id, string $header, string $kind = 'text'): array
    {
        return ['id' => $id, 'header' => $header, 'kind' => $kind];
    }

    protected static function isRole(User $user, string ...$roles): bool
    {
        return $user->role === UserRole::Superadmin || in_array($user->role->value, $roles, true);
    }
}
