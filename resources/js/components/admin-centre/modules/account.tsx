import { Form, Link, usePage } from '@inertiajs/react';
import { ExternalLink } from 'lucide-react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    Block,
    Facts,
    Initials,
    PageIntro,
    Pill,
    Tabs,
    day,
    fieldClass,
    primary,
    useCentre,
} from '@/components/admin-centre/kit';
import InputError from '@/components/input-error';
import type { Auth } from '@/types/auth';

/** The signed-in administrator's own profile, security and preferences. */
export function Account({ live, record }: ModuleProps) {
    const { go } = useCentre();
    const { auth } = usePage<{ auth: Auth }>().props;
    const tab =
        record === 'security' || record === 'preferences' ? record : 'profile';

    return (
        <div className="space-y-5">
            <PageIntro
                title="My account"
                description="Your profile, sign-in security and notifications."
                tag="live"
            />
            <Tabs
                label="My account"
                value={tab}
                onChange={(id) => go('account', id)}
                tabs={[
                    { id: 'profile', label: 'Profile' },
                    { id: 'security', label: 'Password and security' },
                    { id: 'preferences', label: 'Notifications and display' },
                ]}
            />
            {tab === 'profile' && (
                <Block title="Profile" tag="live">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <Initials name={auth.user.name} size="lg" />
                        <Facts
                            columns="sm:grid-cols-3"
                            items={[
                                ['Name', auth.user.name],
                                ['Email', auth.user.email],
                                [
                                    'Role',
                                    live.workspace === 'Superadmin'
                                        ? 'Super administrator'
                                        : live.workspace,
                                ],
                                [
                                    'Email verified',
                                    auth.user.email_verified_at ? 'Yes' : 'No',
                                ],
                                [
                                    'Two-step sign-in',
                                    auth.user.two_factor_enabled ? 'On' : 'Off',
                                ],
                                ['Member since', day(auth.user.created_at)],
                            ]}
                        />
                    </div>
                    <Link
                        href="/settings/profile"
                        className={`${primary} mt-4 inline-flex`}
                    >
                        Edit name and email{' '}
                        <ExternalLink aria-hidden="true" className="h-4 w-4" />
                    </Link>
                </Block>
            )}
            {tab === 'profile' && (
                <section
                    aria-labelledby="danger-zone"
                    className="rounded-xl border border-red-200 bg-white p-4"
                >
                    <h3 id="danger-zone" className="font-semibold text-red-800">
                        Danger zone
                    </h3>
                    <ul className="mt-2 divide-y divide-line text-sm">
                        <li className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span>
                                <span className="block font-medium">
                                    Sign out of this device
                                </span>
                                <span className="text-xs text-muted-ink">
                                    You will need your password to come back.
                                </span>
                            </span>
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="inline-flex min-h-11 items-center rounded-lg border border-red-200 px-4 font-semibold text-red-700 hover:bg-red-50"
                            >
                                Sign out
                            </Link>
                        </li>
                        <li className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span>
                                <span className="block font-medium">
                                    Delete my account
                                </span>
                                <span className="text-xs text-muted-ink">
                                    Permanent. Done on the profile settings
                                    page, which asks for your password.
                                </span>
                            </span>
                            <Link
                                href="/settings/profile"
                                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-red-200 px-4 font-semibold text-red-700 hover:bg-red-50"
                            >
                                Go to deletion
                                <ExternalLink
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                            </Link>
                        </li>
                    </ul>
                </section>
            )}
            {tab === 'security' && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title="Change password" tag="live">
                        <Form
                            {...SecurityController.update.form()}
                            options={{ preserveScroll: true }}
                            resetOnError={[
                                'password',
                                'password_confirmation',
                                'current_password',
                            ]}
                            resetOnSuccess
                            className="space-y-4"
                        >
                            {({ processing, errors, recentlySuccessful }) => (
                                <>
                                    <label className="block text-sm">
                                        <span className="mb-1 block font-medium">
                                            Current password
                                        </span>
                                        <input
                                            type="password"
                                            name="current_password"
                                            autoComplete="current-password"
                                            className={fieldClass}
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.current_password}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        <span className="mb-1 block font-medium">
                                            New password
                                        </span>
                                        <input
                                            type="password"
                                            name="password"
                                            autoComplete="new-password"
                                            className={fieldClass}
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={errors.password}
                                        />
                                    </label>
                                    <label className="block text-sm">
                                        <span className="mb-1 block font-medium">
                                            Confirm new password
                                        </span>
                                        <input
                                            type="password"
                                            name="password_confirmation"
                                            autoComplete="new-password"
                                            className={fieldClass}
                                        />
                                        <InputError
                                            className="mt-1"
                                            message={
                                                errors.password_confirmation
                                            }
                                        />
                                    </label>
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className={primary}
                                        >
                                            Save password
                                        </button>
                                        {recentlySuccessful && (
                                            <span className="text-sm text-green-700">
                                                Saved.
                                            </span>
                                        )}
                                    </div>
                                </>
                            )}
                        </Form>
                    </Block>
                    <Block title="Two-step sign-in and passkeys" tag="live">
                        <p className="text-sm">
                            Two-step sign-in is{' '}
                            <strong>
                                {auth.user.two_factor_enabled ? 'on' : 'off'}
                            </strong>
                            . Administrators should turn it on.
                        </p>
                        <Link
                            href="/settings/security"
                            className={`${primary} mt-4 inline-flex`}
                        >
                            Manage two-step sign-in{' '}
                            <ExternalLink
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </Link>
                    </Block>
                    <Block title="Active sessions" tag="live">
                        <ul className="divide-y divide-line text-sm">
                            <li className="flex items-center justify-between gap-2 py-2">
                                <span>
                                    <span className="block font-medium">
                                        This device
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        Signed in now
                                    </span>
                                </span>
                                <Pill tone="green">Current</Pill>
                            </li>
                        </ul>
                        <p className="mt-2 text-xs text-muted-ink">
                            A list of your other signed-in devices, with a way
                            to sign them out, is not available yet.
                        </p>
                    </Block>
                </div>
            )}
            {tab === 'preferences' && (
                <Block title="Notifications for me" tag="live">
                    <p className="text-sm">
                        Choose which in-app notices you get. Email and SMS are
                        not sent.
                    </p>
                    <Link
                        href="/settings/notifications"
                        className={`${primary} mt-4 inline-flex`}
                    >
                        Notification choices{' '}
                        <ExternalLink aria-hidden="true" className="h-4 w-4" />
                    </Link>
                </Block>
            )}
            {tab === 'preferences' && (
                <Block title="Display" tag="live">
                    <p className="text-sm">
                        Light or dark appearance is set on the appearance page.
                        The sidebar remembers which groups you open on this
                        device.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                            href="/settings/appearance"
                            className={`${primary} inline-flex`}
                        >
                            Appearance{' '}
                            <ExternalLink
                                aria-hidden="true"
                                className="h-4 w-4"
                            />
                        </Link>
                        <button
                            type="button"
                            onClick={() => {
                                window.localStorage.removeItem(
                                    'shopmate.admin.groups.v2',
                                );
                                window.localStorage.removeItem(
                                    'shopmate.admin.sampleNotice',
                                );
                                window.localStorage.removeItem(
                                    'shopmate.admin.sidebar',
                                );
                                window.location.reload();
                            }}
                            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-page"
                        >
                            Reset sidebar layout
                        </button>
                    </div>
                </Block>
            )}
        </div>
    );
}
