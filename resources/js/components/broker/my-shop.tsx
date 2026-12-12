import { useForm } from '@inertiajs/react';
import { ArrowUpRight, Copy } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { brokerCard, fieldClass, PhotoThumb } from '@/components/broker/ui';
import { Button } from '@/components/ui/button';

export type BrokerShop = {
    name: string;
    description: string | null;
    slug: string;
    url: string;
    logo: string | null;
    cover: string | null;
};

/** The broker's public shop: name, description, logo and cover. Saved in the database. */
export function MyShop({ shop }: { shop: BrokerShop }) {
    const form = useForm<{
        shop_name: string;
        description: string;
        logo: File | null;
        cover: File | null;
        remove_logo: boolean;
        remove_cover: boolean;
    }>({
        shop_name: shop.name,
        description: shop.description ?? '',
        logo: null,
        cover: null,
        remove_logo: false,
        remove_cover: false,
    });
    const address = `${window.location.origin}${shop.url}`;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/broker/shop', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.setData((data) => ({
                    ...data,
                    logo: null,
                    cover: null,
                    remove_logo: false,
                    remove_cover: false,
                }));
                toast.success('Your shop was saved');
            },
        });
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            <header>
                <h2 className="text-[clamp(1.375rem,3vw,1.75rem)] leading-tight font-bold">
                    My Shop
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                    This is how shoppers see you on Aire. Your products appear
                    in the marketplace under your shop name.
                </p>
            </header>

            <section className={`${brokerCard} space-y-2`}>
                <h3 className="font-semibold">Shop address</h3>
                <p className="text-sm break-all">{address}</p>
                <p className="text-xs text-slate-600">
                    The address is made from your first shop name and stays the
                    same, so links you have shared keep working.
                </p>
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        onClick={() =>
                            void navigator.clipboard
                                .writeText(address)
                                .then(() => toast.success('Shop link copied'))
                        }
                    >
                        <Copy className="size-4" /> Copy link
                    </Button>
                    <Button
                        asChild
                        type="button"
                        variant="outline"
                        className="min-h-11"
                    >
                        <a href={shop.url}>
                            <ArrowUpRight className="size-4" /> View my shop
                        </a>
                    </Button>
                </div>
            </section>

            <section className={`${brokerCard} space-y-3`}>
                <label className="block space-y-1 text-sm font-medium">
                    <span>Shop name</span>
                    <input
                        value={form.data.shop_name}
                        maxLength={80}
                        required
                        onChange={(event) =>
                            form.setData('shop_name', event.target.value)
                        }
                        className={fieldClass}
                    />
                    {form.errors.shop_name && (
                        <span className="text-sm text-red-700">
                            {form.errors.shop_name}
                        </span>
                    )}
                </label>
                <label className="block space-y-1 text-sm font-medium">
                    <span>About your business</span>
                    <textarea
                        value={form.data.description}
                        maxLength={1000}
                        rows={4}
                        onChange={(event) =>
                            form.setData('description', event.target.value)
                        }
                        className={`${fieldClass} h-auto py-2`}
                    />
                </label>
            </section>

            <section className="grid gap-4 md:grid-cols-2">
                {(
                    [
                        ['logo', 'Logo', shop.logo, 'size-20 rounded-full'],
                        [
                            'cover',
                            'Cover picture',
                            shop.cover,
                            'aspect-[3/1] w-full',
                        ],
                    ] as const
                ).map(([field, label, current, size]) => (
                    <div key={field} className={`${brokerCard} space-y-2`}>
                        <h3 className="font-semibold">{label}</h3>
                        {current && !form.data[`remove_${field}`] ? (
                            <PhotoThumb src={current} className={size} />
                        ) : (
                            <p className="text-sm text-slate-600">
                                No picture yet.
                            </p>
                        )}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            aria-label={`Choose a ${label.toLowerCase()}`}
                            onChange={(event) =>
                                form.setData(
                                    field,
                                    event.target.files?.[0] ?? null,
                                )
                            }
                            className={`${fieldClass} py-2`}
                        />
                        {form.errors[field] && (
                            <p className="text-sm text-red-700">
                                {form.errors[field]}
                            </p>
                        )}
                        {current && (
                            <label className="flex min-h-11 items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data[`remove_${field}`]}
                                    onChange={(event) =>
                                        form.setData(
                                            `remove_${field}`,
                                            event.target.checked,
                                        )
                                    }
                                />
                                Remove the current picture
                            </label>
                        )}
                    </div>
                ))}
            </section>

            <Button
                type="submit"
                disabled={form.processing}
                className="min-h-11"
            >
                {form.processing ? 'Saving…' : 'Save my shop'}
            </Button>
        </form>
    );
}
