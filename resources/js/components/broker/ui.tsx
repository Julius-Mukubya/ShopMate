import { Link } from '@inertiajs/react';
import { ArrowRight, FlaskConical, ImageIcon, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export const brokerCard =
    'min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5';
export const fieldClass =
    'min-h-11 w-full rounded-lg border border-line bg-white px-3 text-base text-ink sm:text-sm';

export function Panel({
    title,
    action,
    children,
    className,
}: {
    title: string;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section className={cn(brokerCard, className)}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-slate-950 sm:text-lg">{title}</h2>
                {action}
            </div>
            {children}
        </section>
    );
}

export function PhotoThumb({
    src,
    className,
}: {
    src?: string | null;
    className?: string;
}) {
    return src ? (
        <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            className={cn(
                'shrink-0 rounded-xl bg-slate-100 object-cover',
                className,
            )}
        />
    ) : (
        <span
            aria-hidden="true"
            className={cn(
                'grid shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400',
                className,
            )}
        >
            <ImageIcon className="size-5" />
        </span>
    );
}

export function SearchField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (text: string) => void;
}) {
    return (
        <div className="relative min-w-0">
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-3 left-3 size-5 text-slate-500"
            />
            <Input
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                aria-label={label}
                placeholder={label}
                className="min-h-11 bg-white pl-10"
            />
        </div>
    );
}

export function DemoNotice({ children }: { children: ReactNode }) {
    return (
        <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
            <FlaskConical
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
            />
            <span>
                <strong>Preview · Sample data.</strong> {children}
            </span>
        </p>
    );
}

export function PageLink({
    href,
    children,
}: {
    href: string;
    children: ReactNode;
}) {
    return (
        <Button variant="outline" className="min-h-11" asChild>
            <Link href={href}>
                {children}
                <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
        </Button>
    );
}

export function SummaryCard({
    title,
    value,
    icon: Icon,
    hint,
    compact = false,
}: {
    title: string;
    value: string;
    icon: LucideIcon;
    hint?: string;
    compact?: boolean;
}) {
    return (
        <div className={`${brokerCard} ${compact ? 'p-3 sm:p-3.5' : ''}`}>
            <div className={compact ? 'flex min-w-0 items-center gap-2' : ''}>
                <div
                    className={`${compact ? 'size-8 rounded-lg' : 'mb-3 size-9 rounded-xl'} grid shrink-0 place-items-center bg-sky-50 text-sky-800`}
                >
                    <Icon aria-hidden="true" className="size-4" />
                </div>
                <p
                    className={`${compact ? 'min-w-0 text-xs sm:text-sm' : 'text-sm'} font-medium text-slate-600`}
                >
                    {title}
                </p>
            </div>
            <p
                className={
                    compact
                        ? 'mt-2 text-[clamp(1.125rem,5.3vw,1.5rem)] leading-tight font-semibold tracking-tight whitespace-nowrap text-slate-950 tabular-nums'
                        : 'mt-1 text-lg font-bold break-words text-slate-950 sm:text-2xl'
                }
            >
                {value}
            </p>
            {hint && (
                <p
                    className={`${compact ? 'mt-2' : 'mt-1'} text-xs leading-relaxed text-slate-600`}
                >
                    {hint}
                </p>
            )}
        </div>
    );
}
