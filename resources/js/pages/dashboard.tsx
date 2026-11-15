import { Head, Link } from '@inertiajs/react';

type Props = {
    role: string;
};

const destinations: Record<string, { title: string; href: string; description: string } | null> = {
    seller: {
        title: 'Manage products',
        href: '/seller/products',
        description: 'Submit products and follow their moderation status.',
    },
    operations: {
        title: 'Product moderation',
        href: '/admin/operations/moderation',
        description: 'Review marketplace product submissions.',
    },
    superadmin: {
        title: 'Product moderation',
        href: '/admin/operations/moderation',
        description: 'Review marketplace product submissions.',
    },
    customer: null,
    support: null,
    finance: null,
};

export default function Dashboard({ role }: Props) {
    const destination = destinations[role] ?? null;

    return (
        <>
            <Head title="Dashboard" />
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6 text-neutral-900 dark:text-neutral-100">
                <header className="space-y-2">
                    <p className="text-sm font-medium uppercase tracking-wide text-neutral-500">ShopMate workspace</p>
                    <h1 className="text-3xl font-semibold">Dashboard</h1>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">
                        Your account is assigned the {role.replace(/_/g, ' ')} role.
                    </p>
                </header>

                {destination ? (
                    <Link
                        href={destination.href}
                        className="rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-neutral-600"
                    >
                        <h2 className="text-lg font-semibold">{destination.title}</h2>
                        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{destination.description}</p>
                        <span className="mt-5 inline-flex rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white dark:bg-neutral-100 dark:text-neutral-900">
                            Open workspace
                        </span>
                    </Link>
                ) : (
                    <div className="rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-950">
                        <h2 className="text-lg font-semibold">ShopMate is being set up</h2>
                        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                            Your workspace will be available as the marketplace features are migrated.
                        </p>
                    </div>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: '/dashboard',
        },
    ],
};
