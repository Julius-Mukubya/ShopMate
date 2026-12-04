import { Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';

const examples = [
    'Black school shoes, size 38',
    'Kitenge fabric, 6 yards',
    'Tecno Spark 20 screen',
];

/**
 * "Request a product" opens a small search-style box instead of leaving the
 * page. What the shopper types becomes the request's title on the next step.
 */
export default function RequestProductButton({
    className,
    children,
}: {
    className: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const query = text.trim();

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (query === '') return;

        // Signs the shopper in first if needed, then opens the full form.
        router.visit(`/requests/new?title=${encodeURIComponent(query)}`);
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={className}
            >
                {children}
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="top-[12%] translate-y-0 gap-3 bg-white p-4 sm:top-[18%] sm:p-5">
                    <DialogTitle className="pr-8 text-lg font-bold text-ink">
                        What are you looking for?
                    </DialogTitle>
                    <DialogDescription className="text-sm text-muted-ink">
                        Shops that have it send you offers with their price. You
                        choose one or ignore them.
                    </DialogDescription>
                    <form onSubmit={submit} className="flex gap-2">
                        <label className="relative min-w-0 flex-1">
                            <span className="sr-only">Product you need</span>
                            <Search
                                aria-hidden="true"
                                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-ink"
                            />
                            <input
                                autoFocus
                                maxLength={255}
                                value={text}
                                onChange={(event) =>
                                    setText(event.target.value)
                                }
                                placeholder="Describe the product"
                                className="h-11 w-full rounded-lg border border-line bg-page pr-3 pl-9 text-base text-ink focus:border-brand focus:bg-white focus:ring-1 focus:ring-brand focus:outline-none sm:text-sm"
                            />
                        </label>
                        <button
                            type="submit"
                            disabled={query === ''}
                            className="h-11 shrink-0 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                        >
                            Continue
                        </button>
                    </form>
                    {query === '' ? (
                        <div className="flex flex-wrap items-center gap-2 text-[13px]">
                            <span className="text-muted-ink">For example:</span>
                            {examples.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    onClick={() => setText(example)}
                                    className="h-8 rounded-full border border-line px-3 text-ink hover:border-brand"
                                >
                                    {example}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <p className="text-[13px] text-muted-ink">
                            It may already be here:{' '}
                            <Link
                                href={`/products?search=${encodeURIComponent(query)}`}
                                className="font-semibold text-brand hover:underline"
                            >
                                search ShopMate for “{query}”
                            </Link>
                        </p>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
