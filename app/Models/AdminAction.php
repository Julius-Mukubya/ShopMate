<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\AppendOnly;
use App\Models\Concerns\ProtectsHistory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * One access change made by an administrator. Never edited or deleted.
 *
 * @property int $id
 * @property int|null $actor_id
 * @property int|null $target_user_id
 * @property string $action
 * @property array<string, mixed>|null $details
 * @property string|null $subject_type
 * @property int|null $subject_id
 * @property string|null $reason
 * @property string|null $actor_role
 * @property Carbon|null $created_at
 */
#[Fillable(['actor_id', 'target_user_id', 'action', 'details', 'subject_type', 'subject_id', 'reason', 'actor_role'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class AdminAction extends Model
{
    use AppendOnly, ProtectsHistory;

    public const UPDATED_AT = null;

    /** Plain words for each action, for the activity list. */
    public const LABELS = [
        'selling_on' => 'Turned on selling',
        'selling_off' => 'Turned off selling',
        'broker_on' => 'Turned on broker access',
        'broker_off' => 'Turned off broker access',
        'role_changed' => 'Changed role',
        'suspended' => 'Suspended account',
        'unsuspended' => 'Lifted suspension',
        'account_closed' => 'Closed account',
        'application_approved' => 'Approved application',
        'application_rejected' => 'Rejected application',
        'application_changes_requested' => 'Asked for changes to an application',
        'document_reviewed' => 'Checked a document',
        'product_approved' => 'Approved product',
        'product_rejected' => 'Rejected product',
        'campaign_approved' => 'Approved campaign',
        'campaign_rejected' => 'Rejected campaign',
        'payout_held' => 'Held payout',
        'payout_paid' => 'Recorded payout as paid',
        'settings_changed' => 'Changed platform settings',
        'broker_terms_changed' => 'Changed a product\'s broker terms',
        'broker_listing_decided' => 'Decided a broker listing',
        'support_case_updated' => 'Updated support case',
        'refund_approved' => 'Approved refund',
        'refund_rejected' => 'Rejected refund',
        'refund_completed' => 'Recorded refund as completed',
        'settlement_released' => 'Released settlement',
        'cash_collected_recorded' => 'Recorded cash collected on delivery',
        'settlement_held' => 'Held settlement',
        'dispute_resolved' => 'Resolved dispute',
        'dispute_assigned' => 'Took dispute',
        'return_decided' => 'Decided return',
        'review_hidden' => 'Hid review',
        'review_restored' => 'Restored review',
        'report_resolved' => 'Resolved report',
        'report_note_added' => 'Added a note to a report',
        'report_assigned' => 'Assigned a report',
        'commission_rule_created' => 'Added a commission rule',
        'commission_rule_ended' => 'Ended a commission rule',
        'commission_payment_recorded' => 'Recorded a commission payment',
        'commission_waived' => 'Waived commission owed',
        'category_changed' => 'Changed category',
        'shop_paused' => 'Paused shop',
        'shop_reopened' => 'Reopened shop',
        'banner_changed' => 'Changed banner',
        'featured_changed' => 'Changed featured placement',
        'announcement_published' => 'Published announcement',
        'announcement_changed' => 'Changed announcement',
        'announcement_scheduled' => 'Scheduled announcement',
        'announcement_archived' => 'Archived announcement',
        'announcement_restored' => 'Restored announcement',
        'legacy_role_migrated' => 'Migrated legacy role',
        'references_backfilled' => 'Filled in missing reference numbers',
        'ledger_reconciled' => 'Recorded missing earnings for an order',
        'account_deleted' => 'Deleted account',
        'shop_verified' => 'Gave verified badge',
        'shop_unverified' => 'Removed verified badge',
    ];

    protected function casts(): array
    {
        return ['details' => 'array'];
    }

    /**
     * Records one decision. Subject and reason are optional so existing
     * callers keep working; new decisions should give both.
     *
     * @param  array<string, mixed>  $details
     */
    public static function record(?User $actor, string $action, ?User $target, array $details = [], ?Model $subject = null, ?string $reason = null): self
    {
        return self::query()->create([
            'actor_id' => $actor?->id,
            'target_user_id' => $target?->id,
            'action' => $action,
            'details' => $details === [] ? null : $details,
            'subject_type' => $subject === null ? null : self::subjectType($subject),
            'subject_id' => $subject?->getKey(),
            'reason' => $reason === null ? null : mb_substr($reason, 0, 1000),
            'actor_role' => $actor === null ? 'console' : $actor->role->value,
        ]);
    }

    /** A short, stable name for the kind of record, e.g. "supplier_application". */
    public static function subjectType(Model $subject): string
    {
        return Str::snake(class_basename($subject));
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    /** @return BelongsTo<User, $this> */
    public function target(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }
}
