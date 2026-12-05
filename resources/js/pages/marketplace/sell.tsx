import { Head } from '@inertiajs/react';
import { CheckCircle2, Store } from 'lucide-react';
import type { FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import {
    AccessRequestPage,
    RequestBlocked,
    RequestSent,
    SignInFirst,
} from '@/components/marketplace/access-request';
import type { AccessRequestState } from '@/components/marketplace/access-request';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
    signedIn: boolean;
    accessRequired: boolean;
    /** Why the account cannot ask to sell its own products, or null if it can. */
    blocked: string | null;
    accessRequest: AccessRequestState;
};

/** "Sell on Aire": the way in for suppliers, who sell their own products. */
export default function SellPage({
    signedIn,
    accessRequired,
    blocked,
    accessRequest,
}: Props) {
    const form = useForm({
        shopName: '',
        category: '',
        location: '',
        phone: '',
        details: '',
    });
    const pending =
        accessRequest !== null &&
        ['open', 'investigating'].includes(accessRequest.status);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.transform((data) => ({
            subject: 'Seller access request',
            priority: 'normal',
            message: [
                `Shop name: ${data.shopName.trim()}`,
                `Products: ${data.category.trim()}`,
                `Location: ${data.location.trim()}`,
                `Contact phone: ${data.phone.trim()}`,
                `About the shop: ${data.details.trim()}`,
            ].join('\n'),
        }));
        form.post('/support-cases', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <>
            <Head title="Sell on Aire" />
            <AccessRequestPage
                crumb="Sell on Aire"
                icon={<Store className="size-7" aria-hidden="true" />}
                kicker="For independent shops across Uganda"
                title="Sell on Aire"
                intro="Sell your own products. You list them, set the prices, manage your stock and deliver the orders, all from one supplier dashboard."
                points={[
                    'Your shop and products appear to shoppers across Uganda.',
                    'Brokers you approve can resell your products.',
                    'Our team reviews every request before selling is enabled.',
                ]}
                notice={
                    accessRequired && (
                        <Alert className="mt-6 border-blue-200 bg-blue-50 text-blue-950">
                            <Store />
                            <AlertDescription>
                                Selling access hasn’t been enabled for this
                                account yet. Get started or check your request
                                status here.
                            </AlertDescription>
                        </Alert>
                    )
                }
            >
                {!signedIn ? (
                    <SignInFirst
                        href="/sell/start"
                        heading="Start with your account"
                    />
                ) : pending ? (
                    <RequestSent
                        request={accessRequest}
                        waiting="Your shop details are with our team. Selling access is still pending."
                    />
                ) : blocked ? (
                    <RequestBlocked reason={blocked} />
                ) : (
                    <>
                        <h2 id="request-heading" className="text-xl font-bold">
                            Tell us about your shop
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-gray-600">
                            Send your details to our team to request selling
                            access.
                        </p>
                        {accessRequest && (
                            <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm leading-relaxed text-gray-600">
                                Request #{accessRequest.id} was marked resolved.
                                Selling access is not active yet. Contact
                                support for an update, or send updated details
                                below.
                            </p>
                        )}
                        <form onSubmit={submit} className="mt-6 space-y-5">
                            <div className="space-y-2">
                                <Label htmlFor="shop-name">
                                    Shop or business name
                                </Label>
                                <Input
                                    id="shop-name"
                                    className="min-h-11"
                                    required
                                    maxLength={120}
                                    autoComplete="organization"
                                    value={form.data.shopName}
                                    onChange={(e) =>
                                        form.setData('shopName', e.target.value)
                                    }
                                    placeholder="Your shop name"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="shop-category">
                                    What do you sell?
                                </Label>
                                <Input
                                    id="shop-category"
                                    className="min-h-11"
                                    required
                                    maxLength={100}
                                    value={form.data.category}
                                    onChange={(e) =>
                                        form.setData('category', e.target.value)
                                    }
                                    placeholder="e.g. Electronics, fashion, home essentials"
                                />
                            </div>
                            <div className="grid gap-5 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="shop-location">
                                        Town or district
                                    </Label>
                                    <Input
                                        id="shop-location"
                                        className="min-h-11"
                                        required
                                        maxLength={100}
                                        autoComplete="address-level2"
                                        value={form.data.location}
                                        onChange={(e) =>
                                            form.setData(
                                                'location',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="e.g. Kampala"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="shop-phone">
                                        Contact phone
                                    </Label>
                                    <Input
                                        id="shop-phone"
                                        className="min-h-11"
                                        type="tel"
                                        required
                                        maxLength={50}
                                        autoComplete="tel"
                                        value={form.data.phone}
                                        onChange={(e) =>
                                            form.setData(
                                                'phone',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="e.g. +256 7XX XXX XXX"
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="shop-details">
                                    About your shop{' '}
                                    <span className="font-normal text-gray-500">
                                        (optional)
                                    </span>
                                </Label>
                                <textarea
                                    id="shop-details"
                                    rows={3}
                                    maxLength={1000}
                                    value={form.data.details}
                                    onChange={(e) =>
                                        form.setData('details', e.target.value)
                                    }
                                    placeholder="Tell us about your products or share your current shop link."
                                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                />
                            </div>
                            {Object.keys(form.errors).length > 0 && (
                                <div role="alert">
                                    <InputError
                                        message={Object.values(
                                            form.errors,
                                        ).join(' ')}
                                    />
                                </div>
                            )}
                            <Button
                                type="submit"
                                loading={form.processing}
                                className="min-h-11 w-full"
                            >
                                {!form.processing && (
                                    <CheckCircle2 aria-hidden="true" />
                                )}
                                {form.processing
                                    ? 'Sending request…'
                                    : 'Request selling access'}
                            </Button>
                            <p className="text-xs leading-relaxed text-gray-500">
                                This sends a request to our team. You can start
                                setting up your store once selling access is
                                enabled.
                            </p>
                        </form>
                    </>
                )}
            </AccessRequestPage>
        </>
    );
}
