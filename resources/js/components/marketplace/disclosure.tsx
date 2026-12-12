import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * One collapsible row, about 44px tall when closed. Controlled, so the page
 * can open it (for example from the rating summary).
 */
export default function Disclosure({
    id,
    title,
    summary,
    open,
    onToggle,
    children,
}: {
    id: string;
    title: ReactNode;
    /** A short note on the right of the closed row. */
    summary?: ReactNode;
    open: boolean;
    onToggle: (open: boolean) => void;
    children: ReactNode;
}) {
    return (
        <section id={id} className="scroll-mt-14 border-t border-line">
            <h2>
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`${id}-panel`}
                    onClick={() => onToggle(!open)}
                    className="flex min-h-11 w-full items-center gap-2 px-2 text-left text-sm font-semibold text-ink"
                >
                    <span className="min-w-0 flex-1 truncate">{title}</span>
                    {summary && !open && (
                        <span className="truncate text-xs font-normal text-muted-ink">
                            {summary}
                        </span>
                    )}
                    <ChevronDown
                        aria-hidden="true"
                        className={cn(
                            'size-4 shrink-0 text-muted-ink transition-transform',
                            open && 'rotate-180',
                        )}
                    />
                </button>
            </h2>
            {open && (
                <div id={`${id}-panel`} className="px-2 pb-3">
                    {children}
                </div>
            )}
        </section>
    );
}
