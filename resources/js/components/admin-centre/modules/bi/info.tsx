import { Info } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

/**
 * A small information icon with a short explanation: shown on hover or keyboard focus on desktop, and opened by tap on
 * touch screens. It carries definitions, calculation methods, limits and coverage, so they stay out of the page itself.
 */
export function InfoTip({
    children,
    label = 'About this figure',
    align = 'left',
}: {
    children: string;
    label?: string;
    align?: 'left' | 'right';
}) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLSpanElement>(null);
    const id = useId();

    useEffect(() => {
        if (!open) {
            return;
        }

        const close = (e: Event) => {
            if (!box.current?.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);

        document.addEventListener('pointerdown', close);
        document.addEventListener('keydown', key);

        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('keydown', key);
        };
    }, [open]);

    if (!children) {
        return null;
    }

    return (
        <span
            ref={box}
            className="relative inline-flex align-middle"
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
        >
            <button
                type="button"
                aria-label={label}
                aria-expanded={open}
                aria-describedby={open ? id : undefined}
                onClick={() => setOpen((v) => !v)}
                className="-m-2 grid h-8 w-8 place-items-center rounded-full text-muted-ink hover:text-brand focus-visible:text-brand"
            >
                <Info aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
            {open && (
                <span
                    id={id}
                    role="tooltip"
                    className={`absolute top-full z-30 mt-1.5 w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-white p-2.5 text-left text-xs leading-relaxed font-normal text-ink shadow-md ${align === 'right' ? 'right-0' : 'left-0'}`}
                >
                    {children}
                </span>
            )}
        </span>
    );
}
