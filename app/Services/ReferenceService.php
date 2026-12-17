<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * The only place that makes the references people quote: ORD-7K9M-4X2P.
 *
 * A reference is a prefix for the kind of record and eight random characters
 * from an alphabet with no 0, 1, I, L, O or U-lookalikes. Every reference is
 * first claimed in `issued_references`, which has a unique index and is never
 * deleted from, so a value is issued once, whatever later happens to the record
 * that carried it (deletion, cancellation, archiving). The claim is a single
 * INSERT IGNORE style statement, so simultaneous requests cannot both win and
 * nobody sees a failure: the loser simply draws another value.
 *
 * Models do not call this directly. They use `App\Models\Concerns\HasReference`.
 */
class ReferenceService
{
    /** 31 characters: digits 2 to 9 and letters without I, L, O. */
    public const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    /** Record kind => prefix. Add a kind here, and in docs/architecture/references.md, before using it. */
    public const PREFIXES = [
        'order' => 'ORD',
        'supplier_application' => 'SUP',
        'broker_application' => 'BRK',
        'payment' => 'PMT',
        'settlement' => 'STL',
        'delivery' => 'DLV',
        'refund' => 'RFD',
        'payout' => 'PAY',
        'dispute' => 'DSP',
        'return' => 'RET',
        'support_case' => 'TKT',
        'sourcing_request' => 'REQ',
        'issue_report' => 'ISS',
        'commission_rule' => 'CMR',
        'commission_payment' => 'CMP',
    ];

    private const ATTEMPTS = 25;

    /** A new reference for this kind of record, already claimed. */
    public function issue(string $type): string
    {
        $prefix = self::PREFIXES[$type] ?? throw new RuntimeException("No reference prefix is defined for “{$type}”.");

        for ($attempt = 0; $attempt < self::ATTEMPTS; $attempt++) {
            $reference = $prefix.'-'.$this->chunk().'-'.$this->chunk();

            if ($this->claim($type, $reference)) {
                return $reference;
            }
        }

        throw new RuntimeException("Could not find an unused {$prefix} reference after ".self::ATTEMPTS.' tries.');
    }

    /**
     * Records a reference as issued. Returns false when it already was, which
     * is how a collision is detected, and also how an existing value is
     * registered safely more than once.
     */
    public function claim(string $type, string $reference): bool
    {
        return DB::table('issued_references')->insertOrIgnore([
            'reference' => $reference,
            'type' => $type,
            'created_at' => now(),
        ]) === 1;
    }

    /** True for a reference in the standard format, e.g. "ORD-7K9M-4X2P". */
    public static function isStandard(string $reference): bool
    {
        return preg_match('/^[A-Z]{3}-['.self::ALPHABET.']{4}-['.self::ALPHABET.']{4}$/', $reference) === 1;
    }

    protected function chunk(): string
    {
        $out = '';

        for ($i = 0; $i < 4; $i++) {
            $out .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }

        return $out;
    }
}
