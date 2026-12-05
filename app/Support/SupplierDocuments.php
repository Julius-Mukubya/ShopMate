<?php

namespace App\Support;

use App\Models\PlatformSetting;
use App\Models\SupplierApplication;

/**
 * Which proof a supplier is asked for. What each paper is, when it makes
 * sense to ask for it, and (set by the Super Admin) whether it is required,
 * optional or not asked at all.
 */
class SupplierDocuments
{
    public const REQUIRED = 'required';

    public const OPTIONAL = 'optional';

    public const OFF = 'off';

    /**
     * @var array<string, array{label: string, hint: string, max: int, default: string}>
     */
    public const TYPES = [
        'id_front' => [
            'label' => 'ID, front',
            'hint' => 'A clear photo of the front of your ID.',
            'max' => 1,
            'default' => self::REQUIRED,
        ],
        'id_back' => [
            'label' => 'ID, back',
            'hint' => 'A clear photo of the back of your ID.',
            'max' => 1,
            'default' => self::REQUIRED,
        ],
        'registration_certificate' => [
            'label' => 'Registration certificate',
            'hint' => 'Your business registration certificate.',
            'max' => 1,
            'default' => self::REQUIRED,
        ],
        'tin_certificate' => [
            'label' => 'TIN certificate',
            'hint' => 'Your Tax Identification Number certificate.',
            'max' => 1,
            'default' => self::OPTIONAL,
        ],
        'licence' => [
            'label' => 'Trading licence or permits',
            'hint' => 'Any licence or permit your business needs to trade.',
            'max' => 3,
            'default' => self::OPTIONAL,
        ],
        'stock_photo' => [
            'label' => 'Photos of your stock',
            'hint' => 'Show some of the products you will sell.',
            'max' => 5,
            'default' => self::REQUIRED,
        ],
        'premises_photo' => [
            'label' => 'Photos of your premises',
            'hint' => 'Your shop, home workspace or warehouse, inside or outside.',
            'max' => 3,
            'default' => self::REQUIRED,
        ],
    ];

    /** The settings key the Super Admin's choices are kept under. */
    public const SETTING = 'supplier_documents';

    /** @return array<string, string> type => required|optional|off */
    public static function modes(): array
    {
        $saved = json_decode((string) PlatformSetting::getValue(self::SETTING, '{}'), true);
        $saved = is_array($saved) ? $saved : [];
        $modes = [];

        foreach (self::TYPES as $type => $definition) {
            $choice = $saved[$type] ?? null;
            $modes[$type] = in_array($choice, [self::REQUIRED, self::OPTIONAL, self::OFF], true)
                ? $choice
                : $definition['default'];
        }

        return $modes;
    }

    /** @param  array<string, string>  $modes */
    public static function save(array $modes): void
    {
        $clean = [];

        foreach (array_keys(self::TYPES) as $type) {
            if (in_array($modes[$type] ?? null, [self::REQUIRED, self::OPTIONAL, self::OFF], true)) {
                $clean[$type] = $modes[$type];
            }
        }

        PlatformSetting::setValue(self::SETTING, json_encode($clean));
    }

    /** Whether this paper makes sense for this business at all. */
    public static function applies(string $type, SupplierApplication $application): bool
    {
        return match ($type) {
            'id_back' => $application->id_type !== 'passport',
            'registration_certificate', 'tin_certificate', 'licence' => $application->is_registered === true,
            'premises_photo' => in_array($application->operation_type, ['physical_shop', 'warehouse', 'home_based'], true),
            default => true,
        };
    }

    /**
     * What to show this applicant: the papers that apply to them and are not
     * switched off, with whether each is required.
     *
     * @return list<array{type: string, label: string, hint: string, max: int, required: bool}>
     */
    public static function slots(SupplierApplication $application): array
    {
        $modes = self::modes();
        $slots = [];

        foreach (self::TYPES as $type => $definition) {
            if ($modes[$type] === self::OFF || ! self::applies($type, $application)) {
                continue;
            }

            $slots[] = [
                'type' => $type,
                'label' => $type === 'id_front' && $application->id_type === 'passport'
                    ? 'Passport photo page'
                    : $definition['label'],
                'hint' => $definition['hint'],
                'max' => $definition['max'],
                'required' => $modes[$type] === self::REQUIRED,
            ];
        }

        return $slots;
    }

    /**
     * The required papers that have not been sent yet.
     *
     * @return list<string> Labels, for the applicant.
     */
    public static function missing(SupplierApplication $application): array
    {
        $sent = $application->documents()->pluck('type')->unique()->all();

        return array_values(array_map(
            fn (array $slot): string => $slot['label'],
            array_filter(self::slots($application), fn (array $slot): bool => $slot['required'] && ! in_array($slot['type'], $sent, true)),
        ));
    }

    /**
     * Whether a paper of this type may be uploaded. Whether it applies is left
     * to the form (the applicant may not have saved their answers yet); what
     * does not apply is dropped when step 3 is saved.
     */
    public static function accepts(string $type): bool
    {
        return isset(self::TYPES[$type]) && self::modes()[$type] !== self::OFF;
    }
}
