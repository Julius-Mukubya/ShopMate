import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

export default function HomeSection({
    id,
    title,
    href,
    linkLabel = 'See all',
    badge,
    className = '',
    compact = false,
    children,
}: {
    id?: string;
    title: string;
    href?: string;
    linkLabel?: string;
    badge?: string;
    className?: string;
    /** A small heading, for pages that keep to the product. */
    compact?: boolean;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            aria-label={title}
            // Leaves room for the sticky header when jumping to a section.
            className={`scroll-mt-20 md:scroll-mt-32 ${className}`}
        >
            <div
                className={`flex items-center justify-between gap-3 ${compact ? 'mb-0.5 min-h-7' : 'mb-1 min-h-8'}`}
            >
                <h2
                    className={
                        compact
                            ? 'flex items-center gap-2 text-sm font-semibold text-ink'
                            : 'flex items-center gap-2 text-lg font-bold tracking-tight text-ink md:text-[22px]'
                    }
                >
                    {title}
                    {badge && (
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-hover">
                            {badge}
                        </span>
                    )}
                </h2>
                {href && (
                    <Link
                        href={href}
                        className="-my-1.5 flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-semibold text-brand hover:text-brand-hover"
                    >
                        {linkLabel}
                        <ChevronRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                )}
            </div>
            {children}
        </section>
    );
}
