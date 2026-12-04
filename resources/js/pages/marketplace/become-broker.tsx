import { Head, useForm } from '@inertiajs/react';
import { CheckCircle2, Handshake } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import {
    AccessRequestPage,
    RequestBlocked,
    RequestSent,
    SignInFirst,
} from '@/components/marketplace/access-request';
import type { AccessRequestState } from '@/components/marketplace/access-request';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
    signedIn: boolean;
    /** Why the account cannot ask to become a broker, or null if it can. */
    blocked: string | null;
    brokerRequest: AccessRequestState;
};

/**
 * "Become a Broker": the way in for brokers, who resell approved suppliers'
 * products. The full application and checks come in a later phase; for now
 * this sends a short request that our team decides on.
 */
export default function BecomeBrokerPage({
    signedIn,
    blocked,
    brokerRequest,
}: Props) {
    const form = useForm({ phone: '', plan: '' });
    const pending =
        brokerRequest !== null &&
        ['open', 'investigating'].includes(brokerRequest.status);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.transform((data) => ({
            subject: 'Broker access request',
            priority: 'normal',
            message: [
                `Contact phone: ${data.phone.trim()}`,
                `How I plan to sell: ${data.plan.trim() || 'Not given'}`,
            ].join('\n'),
        }));
        form.post('/support-cases', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <>
            <Head title="Become a broker" />
            <AccessRequestPage
                crumb="Become a broker"
                icon={<Handshake className="size-7" aria-hidden="true" />}
                kicker="Sell products from approved suppliers"
                title="Become a Broker"
                intro="Resell products from approved suppliers. You add your own markup and promote the products, and the supplier keeps the stock and delivers."
                points={[
                    'Our team approves every broker before they start.',
                    'Approved brokers ask each supplier for permission to resell.',
                    'Suppliers decide which brokers may resell their products.',
                    'Brokers do not list their own products or hold stock.',
                ]}
            >
                {!signedIn ? (
                    <SignInFirst
                        href="/become-broker/start"
                        heading="Start with your account"
                    />
                ) : pending ? (
                    <RequestSent
                        request={brokerRequest}
                        waiting="Our team is reviewing it. Broker access is still pending."
                    />
                ) : blocked ? (
                    <RequestBlocked reason={blocked} />
                ) : (
                    <>
                        <h2 id="request-heading" className="text-xl font-bold">
                            Ask to become a broker
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-gray-600">
                            Send a few details to our team. Your shopping
                            account stays exactly as it is.
                        </p>
                        {brokerRequest && (
                            <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm leading-relaxed text-gray-600">
                                Request #{brokerRequest.id} was marked resolved.
                                Broker access is not active yet. Contact support
                                for an update, or send new details below.
                            </p>
                        )}
                        <form onSubmit={submit} className="mt-6 space-y-5">
                            <div className="space-y-2">
                                <Label htmlFor="broker-phone">
                                    Contact phone
                                </Label>
                                <Input
                                    id="broker-phone"
                                    className="min-h-11"
                                    type="tel"
                                    required
                                    maxLength={50}
                                    autoComplete="tel"
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', e.target.value)
                                    }
                                    placeholder="e.g. +256 7XX XXX XXX"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="broker-plan">
                                    How will you sell?{' '}
                                    <span className="font-normal text-gray-500">
                                        (optional)
                                    </span>
                                </Label>
                                <textarea
                                    id="broker-plan"
                                    rows={3}
                                    maxLength={1000}
                                    value={form.data.plan}
                                    onChange={(e) =>
                                        form.setData('plan', e.target.value)
                                    }
                                    placeholder="e.g. WhatsApp groups, an online shop, market stalls."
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
                                    : 'Request broker access'}
                            </Button>
                            <p className="text-xs leading-relaxed text-gray-500">
                                This sends a request to our team. You can ask
                                suppliers to let you resell once broker access
                                is enabled.
                            </p>
                        </form>
                    </>
                )}
            </AccessRequestPage>
        </>
    );
}
