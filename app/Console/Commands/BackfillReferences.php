<?php

namespace App\Console\Commands;

use App\Models\AdminAction;
use App\Services\ReferenceService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Gives records that predate ReferenceService a reference, and registers every
 * reference that already exists so it can never be issued again. It reports
 * first; nothing is written without --apply and a reason. Existing references,
 * ids and provider identifiers are never changed, and each table's run is
 * written to the admin activity log.
 */
class BackfillReferences extends Command
{
    protected $signature = 'shopmate:backfill-references
        {--apply : Write the references. Without this the command only reports}
        {--reason= : Why this is being run. Required with --apply}
        {--confirm-production : Also required when APP_ENV is production, after a verified backup}
        {--chunk=500 : Rows handled at a time}';

    protected $description = 'Report, and with --apply fill, missing references and register existing ones. Safe to run more than once.';

    /** table => [reference column, kind]. A kind of null is chosen per row. */
    private const TABLES = [
        'orders' => ['order_number', 'order'],
        'supplier_applications' => ['reference', null],
        'payment_attempts' => ['reference', 'payment'],
        'settlements' => ['reference', 'settlement'],
        'deliveries' => ['reference', 'delivery'],
        'refunds' => ['reference', 'refund'],
        'payouts' => ['payout_number', 'payout'],
        'disputes' => ['reference', 'dispute'],
        'return_requests' => ['reference', 'return'],
        'support_cases' => ['reference', 'support_case'],
        'content_reports' => ['reference', 'issue_report'],
        'commission_rules' => ['reference', 'commission_rule'],
        'commission_payments' => ['reference', 'commission_payment'],
        'sourcing_requests' => ['reference', 'sourcing_request'],
    ];

    public function handle(ReferenceService $references): int
    {
        $apply = (bool) $this->option('apply');
        $reason = trim((string) $this->option('reason'));
        $chunk = max(50, (int) $this->option('chunk'));

        if ($apply && $reason === '') {
            $this->components->error('--apply needs --reason="why this is being run".');

            return self::FAILURE;
        }

        if ($apply && app()->isProduction() && ! $this->option('confirm-production')) {
            $this->components->error('This is production. Take and verify a backup, then add --confirm-production.');

            return self::FAILURE;
        }

        foreach (self::TABLES as $table => [$column, $kind]) {
            $missing = DB::table($table)->whereNull($column)->orWhere($column, '')->count();
            $unregistered = DB::table($table)->whereNotNull($column)->where($column, '!=', '')
                ->whereNotExists(fn ($q) => $q->from('issued_references')->whereColumn('issued_references.reference', "{$table}.{$column}"))->count();

            $this->line(sprintf('%-22s %5d without a reference, %5d existing not yet registered', $table, $missing, $unregistered));

            if (! $apply || ($missing === 0 && $unregistered === 0)) {
                continue;
            }

            $registered = $this->register($references, $table, $column, $kind, $chunk);
            $filled = $this->fill($references, $table, $column, $kind, $chunk);

            AdminAction::record(null, 'references_backfilled', null, [
                'table' => $table,
                'column' => $column,
                'registered' => $registered,
                'filled' => $filled,
                'via' => 'shopmate:backfill-references',
            ], null, $reason);

            $this->components->info("{$table}: {$registered} registered, {$filled} filled.");
        }

        $this->duplicateTransactions();

        if (! $apply) {
            $this->components->info('Report only. Nothing was written. Add --apply --reason="..." to write.');
        }

        return self::SUCCESS;
    }

    /** Existing references are recorded as issued, unchanged. */
    private function register(ReferenceService $references, string $table, string $column, ?string $kind, int $chunk): int
    {
        $count = 0;

        DB::table($table)->whereNotNull($column)->where($column, '!=', '')->orderBy('id')
            ->chunkById($chunk, function ($rows) use ($references, $table, $column, $kind, &$count): void {
                foreach ($rows as $row) {
                    $count += $references->claim($this->kindOf($table, $row, $kind), (string) $row->{$column}) ? 1 : 0;
                }
            });

        return $count;
    }

    /** New references for rows that have none, one row at a time so a failure loses nothing. */
    private function fill(ReferenceService $references, string $table, string $column, ?string $kind, int $chunk): int
    {
        $count = 0;

        DB::table($table)->where(fn ($q) => $q->whereNull($column)->orWhere($column, ''))->orderBy('id')
            ->chunkById($chunk, function ($rows) use ($references, $table, $column, $kind, &$count): void {
                foreach ($rows as $row) {
                    $count += DB::table($table)->where('id', $row->id)->where(fn ($q) => $q->whereNull($column)->orWhere($column, ''))
                        ->update([$column => $references->issue($this->kindOf($table, $row, $kind))]);
                }
            });

        return $count;
    }

    private function kindOf(string $table, object $row, ?string $kind): string
    {
        if ($kind !== null) {
            return $kind;
        }

        return ($row->kind ?? 'supplier') === 'broker' ? 'broker_application' : 'supplier_application';
    }

    /** Provider transaction ids shared by several orders stop the unique index being added. */
    private function duplicateTransactions(): void
    {
        $duplicates = DB::table('orders')->whereNotNull('flw_transaction_id')->select('flw_transaction_id')
            ->groupBy('flw_transaction_id')->havingRaw('count(*) > 1')->pluck('flw_transaction_id');

        if ($duplicates->isEmpty()) {
            $this->line('Provider transaction ids: none shared by several orders.');

            return;
        }

        $this->components->warn('Provider transaction ids shared by several orders (resolve with finance, then run migrate again): '.$duplicates->implode(', '));
    }
}
