import { Link } from '@inertiajs/react';

export type SettingsTab =
    | 'profile'
    | 'business'
    | 'security'
    | 'preferences'
    | 'appearance';

const tabs: { id: SettingsTab; label: string; href: string }[] = [
    { id: 'profile', label: 'Personal profile', href: '/settings/profile' },
    {
        id: 'business',
        label: 'Business information',
        href: '/seller/dashboard?view=settings',
    },
    {
        id: 'security',
        label: 'Security and password',
        href: '/settings/security',
    },
    {
        id: 'preferences',
        label: 'Preferences',
        href: '/seller/dashboard?view=preferences',
    },
    { id: 'appearance', label: 'Appearance', href: '/settings/appearance' },
];

/** The settings tabs that stay inside the seller workspace. */
export default function SettingsTabs({ active }: { active: SettingsTab }) {
    return (
        <nav
            aria-label="Settings"
            className="-mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"
        >
            {tabs.map((tab) => (
                <Link
                    key={tab.id}
                    href={tab.href}
                    aria-current={tab.id === active ? 'page' : undefined}
                    className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap ${tab.id === active ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'}`}
                >
                    {tab.label}
                </Link>
            ))}
        </nav>
    );
}
