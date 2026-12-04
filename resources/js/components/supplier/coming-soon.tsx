import { Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Stands in for a Supplier Centre section that has not been built yet. */
export default function ComingSoon({
    icon: Icon,
    title,
    summary,
    planned,
    children,
}: {
    icon: LucideIcon;
    title: string;
    summary: string;
    /** What the section will let a supplier do. */
    planned: string[];
    /** Anything that already works and belongs here. */
    children?: ReactNode;
}) {
    return (
        <div className="space-y-4">
            <section className="mx-auto max-w-2xl rounded-2xl border border-line bg-white p-6 text-center sm:p-10">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-brand">
                    <Icon aria-hidden="true" className="h-7 w-7" />
                </span>
                <p className="mt-4 inline-block rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
                    Coming soon
                </p>
                <h2 className="mt-3 text-xl font-bold tracking-tight">
                    {title}
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-ink">
                    {summary}
                </p>
                <ul className="mx-auto mt-5 max-w-sm space-y-2 text-left text-sm">
                    {planned.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                            <Check
                                aria-hidden="true"
                                className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                            />
                            {item}
                        </li>
                    ))}
                </ul>
            </section>
            {children}
        </div>
    );
}
