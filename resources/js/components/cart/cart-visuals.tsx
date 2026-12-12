import { Link } from '@inertiajs/react';
import {
    Armchair,
    CookingPot,
    Minus,
    Package,
    Plus,
    ShoppingBag,
    Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function CartProductImage({
    src,
    name,
    className,
}: {
    src: string | null;
    name: string;
    className?: string;
}) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const Icon = /sofa|chair|table|furniture/i.test(name)
        ? Armchair
        : /cook|oven|toast|pan|kitchen/i.test(name)
          ? CookingPot
          : /perfume|parfum|scent|beauty|serum/i.test(name)
            ? Sparkles
            : Package;
    return (
        <div
            className={cn(
                'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-slate-50',
                className,
            )}
        >
            {src && failedSrc !== src ? (
                <img
                    src={src}
                    alt={name}
                    loading="lazy"
                    onError={() => setFailedSrc(src)}
                    className="h-full w-full object-cover"
                />
            ) : (
                <div
                    role="img"
                    aria-label={`${name}, product image unavailable`}
                    className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-slate-50 text-slate-400"
                >
                    <Icon className="size-7" aria-hidden="true" />
                    <span className="text-[10px] font-semibold tracking-wide text-slate-500">
                        Aire
                    </span>
                </div>
            )}
        </div>
    );
}

export function CartQuantity({
    name,
    quantity,
    disabled,
    onChange,
    compact = false,
}: {
    name: string;
    quantity: number;
    disabled: boolean;
    onChange: (quantity: number) => void;
    compact?: boolean;
}) {
    const size = compact ? 'size-9' : 'size-11';

    return (
        <div
            className={cn(
                'inline-flex shrink-0 items-center rounded-lg border border-line bg-white',
                compact ? 'h-9' : 'h-12',
            )}
        >
            <Button
                variant="ghost"
                size="icon"
                className={size}
                aria-label={`Decrease quantity of ${name}`}
                disabled={disabled || quantity <= 1}
                onClick={() => onChange(quantity - 1)}
            >
                <Minus className="size-3.5" />
            </Button>
            <span
                className="w-7 text-center text-sm font-semibold tabular-nums"
                aria-live="polite"
                aria-label={`Quantity of ${name}`}
            >
                {quantity}
            </span>
            <Button
                variant="ghost"
                size="icon"
                className={size}
                aria-label={`Increase quantity of ${name}`}
                disabled={disabled}
                onClick={() => onChange(quantity + 1)}
            >
                <Plus className="size-3.5" />
            </Button>
        </div>
    );
}

export function EmptyCart({
    compact = false,
    onBrowse,
}: {
    compact?: boolean;
    onBrowse?: () => void;
}) {
    return (
        <div
            className={cn(
                'flex flex-col items-center text-center',
                compact
                    ? 'px-6 py-12'
                    : 'rounded-2xl border border-line bg-white px-5 py-14 sm:py-20',
            )}
        >
            <div className="relative mb-6 flex size-24 items-center justify-center rounded-full bg-blue-50">
                <div className="absolute -top-1 right-0 size-5 rounded-full border-4 border-white bg-blue-100" />
                <ShoppingBag
                    className="size-10 text-primary"
                    strokeWidth={1.4}
                    aria-hidden="true"
                />
                <div className="absolute bottom-0 -left-1 size-3 rounded-full bg-blue-100" />
            </div>
            <h2
                className={cn(
                    'font-semibold tracking-tight text-ink',
                    compact ? 'text-xl' : 'text-2xl',
                )}
            >
                Your cart is empty
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-muted-ink">
                A good find is just around the corner. Discover something you’ll
                love from local shops.
            </p>
            <Button asChild className="mt-6 h-12 rounded-xl px-6">
                <Link href="/products" onClick={onBrowse}>
                    Browse products
                </Link>
            </Button>
            {!compact && (
                <div className="mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                    {[
                        ['Beauty & care', 'skincare'],
                        ['Home & living', 'home-living'],
                        ['Electronics', 'gadget'],
                        ['Fashion', 'fashion'],
                    ].map(([label, category]) => (
                        <Link
                            key={category}
                            href={`/category/${category}`}
                            className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm text-slate-600 hover:border-primary hover:text-primary"
                        >
                            {label}
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
