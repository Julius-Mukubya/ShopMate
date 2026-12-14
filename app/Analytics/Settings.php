<?php

namespace App\Analytics;

use App\Models\AdminAction;
use App\Models\PlatformSetting;
use App\Models\User;

/**
 * Aire BI's own settings. They only decide what is collected, kept and how
 * insights are judged; none of them touches a financial or marketplace rule.
 */
final class Settings
{
    private const KEY = 'bi.settings';

    /** @var array<string, array{default: mixed, label: string, type: string, min?: int, max?: int, help: string}> */
    public const FIELDS = [
        'collect' => ['default' => true, 'label' => 'Collect behavioural events', 'type' => 'bool', 'help' => 'Turn off to stop recording visits, views and searches. Orders and other business records are unaffected.'],
        'respect_privacy_signals' => ['default' => true, 'label' => 'Respect Do Not Track and Global Privacy Control', 'type' => 'bool', 'help' => 'Visitors whose browser asks not to be tracked are not recorded.'],
        'session_minutes' => ['default' => 30, 'label' => 'Session ends after (minutes)', 'type' => 'int', 'min' => 5, 'max' => 240, 'help' => 'Inactivity that closes a session.'],
        'attribution_days' => ['default' => 30, 'label' => 'Attribution window (days)', 'type' => 'int', 'min' => 1, 'max' => 90, 'help' => 'How far back a visit can be credited for an order. Direct visits never replace a known source.'],
        'conversion_window_days' => ['default' => 7, 'label' => 'Funnel conversion window (days)', 'type' => 'int', 'min' => 1, 'max' => 30, 'help' => 'How long after a session starts its later steps still count.'],
        'raw_event_days' => ['default' => 180, 'label' => 'Keep raw events (days)', 'type' => 'int', 'min' => 30, 'max' => 730, 'help' => 'Older raw events are summarised, then can be pruned.'],
        'session_days' => ['default' => 365, 'label' => 'Keep sessions (days)', 'type' => 'int', 'min' => 90, 'max' => 1095, 'help' => 'Session rows keep source and landing details.'],
        'insight_days' => ['default' => 365, 'label' => 'Keep dismissed insights (days)', 'type' => 'int', 'min' => 30, 'max' => 1095, 'help' => 'Insights you have not dismissed are kept.'],
        'export_days' => ['default' => 7, 'label' => 'Keep export files (days)', 'type' => 'int', 'min' => 1, 'max' => 60, 'help' => 'Generated files are deleted after this.'],
        'frequent_buyer_orders' => ['default' => 3, 'label' => 'Frequent buyer: purchase occasions', 'type' => 'int', 'min' => 2, 'max' => 50, 'help' => 'A customer with at least this many purchase occasions in the period is frequent.'],
        'inactive_days' => ['default' => 90, 'label' => 'Inactive customer after (days)', 'type' => 'int', 'min' => 14, 'max' => 730, 'help' => 'No purchase for this long.'],
        'high_spender_percent' => ['default' => 10, 'label' => 'High spenders: top share (%)', 'type' => 'int', 'min' => 1, 'max' => 50, 'help' => 'Customers in this top share of spending in the period.'],
        'browse_min_views' => ['default' => 8, 'label' => 'Browses without buying: product views', 'type' => 'int', 'min' => 3, 'max' => 100, 'help' => 'Views in the period with no order.'],
        'insight_min_sample' => ['default' => 30, 'label' => 'Insights: minimum sample', 'type' => 'int', 'min' => 5, 'max' => 5000, 'help' => 'An insight needs at least this many observations (views, orders, searches…).'],
        'growth_threshold' => ['default' => 25, 'label' => 'Growth alert threshold (%)', 'type' => 'int', 'min' => 5, 'max' => 500, 'help' => 'Change between periods that is worth pointing out.'],
        'unmet_demand_min' => ['default' => 3, 'label' => 'Unmet demand: minimum searches or requests', 'type' => 'int', 'min' => 2, 'max' => 500, 'help' => 'A search with no results, or a request with no offer, must repeat this often.'],
        'location_precise_days' => ['default' => 30, 'label' => 'Keep captured coordinates (days)', 'type' => 'int', 'min' => 1, 'max' => 365, 'help' => 'Coordinates of a shared device location are removed after this; the derived area stays.'],
        'min_history_days' => ['default' => 28, 'label' => 'Seasonality: minimum days of history', 'type' => 'int', 'min' => 14, 'max' => 730, 'help' => 'Below this, no seasonal claim is made.'],
    ];

    /** Commercial periods (month-day to month-day, or an explicit year range) used by the seasonal reports. */
    public const DEFAULT_SEASONS = [
        ['name' => 'Christmas', 'from' => '12-15', 'to' => '12-31'],
        ['name' => 'Easter', 'from' => '04-01', 'to' => '04-21'],
        ['name' => 'School reopening (Term 1)', 'from' => '02-01', 'to' => '02-15'],
        ['name' => 'Month-end and start of month', 'from' => '10-25', 'to' => '10-31'],
    ];

    /** @return array<string, array{default: mixed, label: string, type: string, min?: int, max?: int, help: string}> */
    private static function fields(): array
    {
        return self::FIELDS;
    }

    /** @return array<string, mixed> */
    public static function all(): array
    {
        $stored = json_decode((string) PlatformSetting::getValue(self::KEY, '{}'), true);
        $stored = is_array($stored) ? $stored : [];
        $out = [];

        foreach (self::FIELDS as $key => $field) {
            $out[$key] = array_key_exists($key, $stored) ? $stored[$key] : $field['default'];
        }

        $groups = $stored['disabled_groups'] ?? [];
        $out['disabled_groups'] = is_array($groups) ? array_values(array_filter($groups, fn ($g): bool => is_string($g) && (Catalogue::GROUPS[$g]['toggle'] ?? false))) : [];
        $out['seasons'] = isset($stored['seasons']) && is_array($stored['seasons']) ? $stored['seasons'] : self::DEFAULT_SEASONS;

        return $out;
    }

    public static function get(string $key): mixed
    {
        return self::all()[$key] ?? (self::FIELDS[$key]['default'] ?? null);
    }

    public static function int(string $key): int
    {
        return (int) self::get($key);
    }

    public static function enabled(): bool
    {
        return (bool) self::get('collect');
    }

    /** Whether events of this group are recorded: collection is on and the group has not been switched off. */
    public static function groupEnabled(string $group): bool
    {
        return self::enabled() && ! in_array($group, (array) self::get('disabled_groups'), true);
    }

    /**
     * Validates and saves. Returns the problems by field; an empty list means saved.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, string>
     */
    public static function save(User $actor, array $input, ?string $reason = null): array
    {
        $before = self::all();
        $next = $before;
        $errors = [];

        foreach (self::fields() as $key => $field) {
            if (! array_key_exists($key, $input)) {
                continue;
            }

            if ($field['type'] === 'bool') {
                $next[$key] = filter_var($input[$key], FILTER_VALIDATE_BOOLEAN);

                continue;
            }

            if (! is_numeric($input[$key]) || (int) $input[$key] != $input[$key]) {
                $errors[$key] = 'Enter a whole number.';

                continue;
            }

            $value = (int) $input[$key];

            if ($value < ($field['min'] ?? 0) || $value > ($field['max'] ?? PHP_INT_MAX)) {
                $errors[$key] = 'Use a number from '.($field['min'] ?? 0).' to '.($field['max'] ?? PHP_INT_MAX).'.';

                continue;
            }

            $next[$key] = $value;
        }

        if (array_key_exists('disabled_groups', $input)) {
            $groups = $input['disabled_groups'];

            if (! is_array($groups)) {
                $errors['disabled_groups'] = 'Choose event groups from the list.';
            } else {
                foreach ($groups as $group) {
                    if (! is_string($group) || ! (Catalogue::GROUPS[$group]['toggle'] ?? false)) {
                        $errors['disabled_groups'] = 'Only behavioural event groups can be switched off.';

                        break;
                    }
                }

                if (! isset($errors['disabled_groups'])) {
                    $next['disabled_groups'] = array_values(array_unique($groups));
                    sort($next['disabled_groups']);
                }
            }
        }

        if (isset($input['seasons'])) {
            $seasons = [];

            foreach ((array) $input['seasons'] as $season) {
                $name = trim((string) ($season['name'] ?? ''));
                $from = (string) ($season['from'] ?? '');
                $to = (string) ($season['to'] ?? '');

                if ($name === '' || preg_match('/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/', $from) !== 1 || preg_match('/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/', $to) !== 1) {
                    $errors['seasons'] = 'Each period needs a name and MM-DD dates.';

                    break;
                }

                $seasons[] = ['name' => mb_substr($name, 0, 60), 'from' => $from, 'to' => $to];
            }

            if (! isset($errors['seasons'])) {
                $next['seasons'] = array_slice($seasons, 0, 20);
            }
        }

        if ($errors !== []) {
            return $errors;
        }

        PlatformSetting::setValue(self::KEY, json_encode($next));
        AdminAction::record($actor, 'analytics_settings_changed', null, ['before' => $before, 'after' => $next], null, $reason);

        return [];
    }
}
