<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Support\AdminCentre\Section;
use App\Support\RequestRules;
use App\Support\Retention;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/**
 * Platform settings, including the commercial and retention policies that
 * are configurable but not yet decided. An unset policy keeps the safe
 * behaviour: nothing is released, paid out or deleted automatically.
 * Only superadmins change settings; every change is audited.
 *
 * @extends Section<PlatformSetting>
 */
class SettingsSection extends Section
{
    /**
     * @return array<string, array{label: string, group: string, type: string, rules: list<string>, help: string, default: mixed}>
     */
    public static function definitions(): array
    {
        $settings = [
            'commission_collection_since' => ['label' => 'Collect cash-order commission from (date)', 'group' => 'fees', 'type' => 'text', 'rules' => ['nullable', 'date_format:Y-m-d'],
                'help' => 'Format 2027-01-31. From this day, suppliers owe commission when they record the cash for an order. Leave empty to keep collection off. Earlier orders are never charged.', 'default' => null],
            'commission_due_days' => ['label' => 'Days a supplier has to pay commission', 'group' => 'fees', 'type' => 'number', 'rules' => ['nullable', 'integer', 'min:0', 'max:180'],
                'help' => 'Counted from the day the cash is recorded. 14 if left empty.', 'default' => null],
            'commission_block_overdue_days' => ['label' => 'Stop cash orders when commission is overdue by (days)', 'group' => 'fees', 'type' => 'number', 'rules' => ['nullable', 'integer', 'min:0', 'max:365'],
                'help' => 'Leave empty to warn only. Online payment stays available.', 'default' => null],
            'platform_fee_percent' => ['label' => 'Platform charge (%)', 'group' => 'fees', 'type' => 'number', 'rules' => ['required', 'numeric', 'min:0', 'max:50'],
                'help' => 'Charged on each sale. Applies to new orders only; recorded orders keep the rate they were sold at.', 'default' => config('marketplace.platform_fee_percent')],
            'broker_markup_cap' => ['label' => 'Highest broker markup (%)', 'group' => 'fees', 'type' => 'number', 'rules' => ['required', 'numeric', 'min:0', 'max:100'],
                'help' => 'Brokers cannot add more than this to a supplier’s price.', 'default' => config('marketplace.broker_markup_cap')],
            'broker_default_per_product' => ['label' => 'Brokers per product: usual number', 'group' => 'general', 'type' => 'number', 'rules' => ['required', 'integer', 'min:1', 'max:100'],
                'help' => 'How many brokers may sell one product unless its supplier chose fewer. Existing brokers are never removed when this changes; a product above the number only stops taking new brokers.', 'default' => config('marketplace.broker_default_per_product')],
            'broker_platform_max_per_product' => ['label' => 'Brokers per product: highest a supplier may allow', 'group' => 'general', 'type' => 'number', 'rules' => ['required', 'integer', 'min:1', 'max:100'],
                'help' => 'No supplier may allow more brokers than this on one product.', 'default' => config('marketplace.broker_platform_max_per_product')],
            'settlement_release_days' => ['label' => 'Days after delivery before a settlement may be released', 'group' => 'money', 'type' => 'number', 'rules' => ['nullable', 'integer', 'min:0', 'max:365'],
                'help' => 'Leave empty until agreed. While empty, finance cannot release settlements.', 'default' => config('marketplace.settlement_release_days')],
            'payouts_enabled' => ['label' => 'Allow payout requests', 'group' => 'money', 'type' => 'yesno', 'rules' => ['required', 'in:yes,no'],
                'help' => 'Off until the payout schedule is approved.', 'default' => config('marketplace.payouts_enabled', false)],
            'payout_minimum' => ['label' => 'Smallest payout (UGX)', 'group' => 'money', 'type' => 'number', 'rules' => ['nullable', 'numeric', 'min:0'],
                'help' => 'Leave empty for no minimum.', 'default' => config('marketplace.payout_minimum')],
            'payout_schedule' => ['label' => 'Payout schedule shown to sellers', 'group' => 'money', 'type' => 'text', 'rules' => ['required', 'string', 'max:100'],
                'help' => 'Text only; it does not move money.', 'default' => null],
            'support_email' => ['label' => 'Support email', 'group' => 'general', 'type' => 'text', 'rules' => ['required', 'email', 'max:255'],
                'help' => 'Shown to users who need help.', 'default' => null],
        ];

        $requestHelp = [
            'expiry_days' => ['Product requests: days before one expires', 'How long a new or renewed request stays open.'],
            'max_renewals' => ['Product requests: renewals allowed', 'How many times a customer may renew an expired request.'],
            'selection_hold_hours' => ['Product requests: hours an offer is held once chosen', 'Used when choosing an offer opens; it has no effect yet.'],
            'daily_limit' => ['Product requests: new requests per customer per day', 'Stops one account flooding traders with requests.'],
            'min_photos' => ['Product requests: fewest photos', 'Every request needs at least this many photos.'],
            'max_photos' => ['Product requests: most photos', 'No request may have more photos than this.'],
            'max_image_mb' => ['Product requests: largest photo (MB)', 'The largest original photo a customer may upload.'],
        ];

        foreach ($requestHelp as $name => [$label, $help]) {
            [$low, $high] = RequestRules::BOUNDS[$name];
            $settings["request_{$name}"] = ['label' => $label, 'group' => 'requests', 'type' => 'number', 'rules' => ['required', 'integer', "min:{$low}", "max:{$high}"],
                'help' => $help, 'default' => config("marketplace.requests.{$name}")];
        }

        foreach (Retention::CATEGORIES as $category => $label) {
            $settings["retention_{$category}_months"] = ['label' => 'Keep: '.$label.' (months)', 'group' => 'retention', 'type' => 'number', 'rules' => ['nullable', 'integer', 'min:1', 'max:240'],
                'help' => 'Leave empty until agreed. Records past the period are only counted under System Health; nothing is deleted automatically.', 'default' => null];
        }

        return $settings;
    }

    public function __construct(private readonly ?string $group = null) {}

    public function viewers(): array
    {
        return $this->group === 'fees' ? ['finance'] : [];
    }

    public function title(): string
    {
        return $this->group === 'fees' ? 'Fees and Commissions' : 'Platform Settings';
    }

    public function description(): string
    {
        return $this->group === 'fees'
            ? 'Charges and broker markup limits. Changes apply to new orders only.'
            : 'Fees, money policies, retention and support details. Unset policies keep the safe behaviour.';
    }

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function listing(Request $request): LengthAwarePaginator
    {
        $rows = [];

        foreach (self::definitions() as $key => $definition) {
            if ($this->group !== null && $definition['group'] !== $this->group) {
                continue;
            }

            $rows[] = $this->row(new PlatformSetting(['key' => $key, 'value' => self::current($key)]));
        }

        return self::paginateArray($rows, $request);
    }

    private static function current(string $key): ?string
    {
        $value = PlatformSetting::getValue($key, self::definitions()[$key]['default'] ?? null);

        return $value === null || $value === '' ? null : (is_bool($value) ? ($value ? '1' : '0') : (string) $value);
    }

    public function columns(): array
    {
        return [self::col('label', 'Setting'), self::col('value', 'Value'), self::col('group', 'Area'), self::col('help', 'What it does')];
    }

    protected function row(Model $record): array
    {
        $definition = self::definitions()[$record->key];
        $value = $record->value;

        if ($definition['type'] === 'yesno') {
            $value = filter_var($value, FILTER_VALIDATE_BOOL) ? 'Yes' : 'No';
        }

        return [
            'id' => $record->key,
            'label' => $definition['label'],
            'value' => $value ?? 'Not set',
            'group' => ucfirst($definition['group']),
            'help' => $definition['help'],
        ];
    }

    public function find(string $id): ?Model
    {
        if (! array_key_exists($id, self::definitions())) {
            return null;
        }

        return new PlatformSetting(['key' => $id, 'value' => self::current($id)]);
    }

    public function detail(Model $record, User $viewer): array
    {
        $row = $this->row($record);

        return [
            'title' => $row['label'],
            'facts' => [['Value', $row['value'], 'text'], ['What it does', $row['help'], 'text']],
            'timeline' => AdminAction::query()->with('actor:id,name')->where('action', 'settings_changed')->latest('id')->limit(100)->get()
                ->filter(fn (AdminAction $a): bool => is_array($a->details) && array_key_exists($record->key, (array) ($a->details['after'] ?? [])))
                ->take(20)
                ->map(fn (AdminAction $a): array => [
                    'at' => self::isoDate($a->created_at), 'text' => 'Changed', 'by' => $a->actor->name ?? 'Console',
                    'from' => self::show($a->details['before'][$record->key] ?? null), 'to' => self::show($a->details['after'][$record->key] ?? null), 'note' => $a->reason,
                ])->values()->all(),
        ];
    }

    private static function show(mixed $value): string
    {
        return $value === null || $value === '' ? 'Not set' : (is_scalar($value) ? (string) $value : json_encode($value, JSON_THROW_ON_ERROR));
    }

    public function actions(Model $record, User $viewer): array
    {
        if ($viewer->role !== UserRole::Superadmin) {
            return [];
        }

        $definition = self::definitions()[$record->key];
        $field = $definition['type'] === 'yesno'
            ? self::field('value', 'New value', 'select', self::options(['yes' => 'Yes', 'no' => 'No']))
            : self::field('value', 'New value (leave empty to unset where allowed)', $definition['type'], null, in_array('required', $definition['rules'], true));

        return [self::action('change', 'Change', true, [$field])];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless($actor->role === UserRole::Superadmin, 403);

        if ($action !== 'change') {
            return parent::act($record, $action, $input, $actor);
        }

        $definition = self::definitions()[$record->key];
        $raw = is_string($input['value'] ?? null) ? trim($input['value']) : null;
        $validated = Validator::make(['value' => $raw === '' ? null : $raw], ['value' => $definition['rules']])->validate();
        $value = $validated['value'];

        if ($definition['type'] === 'yesno') {
            $value = $value === 'yes' ? '1' : '0';
        }

        if ($record->key === 'broker_default_per_product' && (int) $value > (int) self::current('broker_platform_max_per_product')) {
            throw ValidationException::withMessages(['value' => 'The usual number cannot be above the highest a supplier may allow.']);
        }

        if ($record->key === 'broker_platform_max_per_product' && (int) $value < (int) self::current('broker_default_per_product')) {
            throw ValidationException::withMessages(['value' => 'The highest allowed cannot be below the usual number.']);
        }

        if ($record->key === 'request_max_photos' && (int) $value < RequestRules::minPhotos()) {
            throw ValidationException::withMessages(['value' => 'The most photos cannot be below the fewest.']);
        }

        if ($record->key === 'request_min_photos' && (int) $value > RequestRules::maxPhotos()) {
            throw ValidationException::withMessages(['value' => 'The fewest photos cannot be above the most.']);
        }

        $reason = self::reason($input);
        $before = self::current($record->key);

        if ((string) $before === (string) $value) {
            throw ValidationException::withMessages(['value' => 'That is already the value.']);
        }

        PlatformSetting::setValue($record->key, $value);
        AdminAction::record($actor, 'settings_changed', null, ['before' => [$record->key => $before], 'after' => [$record->key => $value]], null, $reason);

        return 'Setting changed.';
    }
}
