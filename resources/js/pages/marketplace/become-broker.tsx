import { Head, useForm } from '@inertiajs/react';
import { CheckCircle2, Clock3, Handshake } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import {
    AccessRequestPage,
    RequestBlocked,
    SignInFirst,
} from '@/components/marketplace/access-request';
import type { AccessRequestState } from '@/components/marketplace/access-request';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Application = {
    reference: string;
    status: string;
    statusLabel: string;
    note: string | null;
    submittedAt: string | null;
    canResubmit: boolean;
    displayName: string | null;
    phone: string | null;
    district: string | null;
    town: string | null;
    plan: string | null;
    idType: string | null;
} | null;

type Props = {
    signedIn: boolean;
    /** Why the account cannot apply, or null if it can. */
    blocked: string | null;
    /** A request sent before the application form existed. */
    brokerRequest: AccessRequestState;
    application: Application;
    idTypes: { value: string; label: string }[];
};

const fieldClass =
    'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none';

/**
 * "Become a Broker": brokers resell approved suppliers' products. The
 * application, with a photo of an ID, is checked and decided by our team.
 */
export default function BecomeBrokerPage({
    signedIn,
    blocked,
    brokerRequest,
    application,
    idTypes,
}: Props) {
    const form = useForm<{
        display_name: string;
        phone: string;
        district: string;
        town: string;
        plan: string;
        id_type: string;
        id_number: string;
        id_front: File | null;
        terms: boolean;
    }>({
        display_name: application?.displayName ?? '',
        phone: application?.phone ?? '',
        district: application?.district ?? '',
        town: application?.town ?? '',
        plan: application?.plan ?? '',
        id_type: application?.idType ?? 'national_id',
        id_number: '',
        id_front: null,
        terms: false,
    });
    const waiting = application !== null && application.status === 'submitted';
    const decided =
        application !== null &&
        ['approved', 'rejected'].includes(application.status);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.post('/become-broker', {
            preserveScroll: true,
            forceFormData: true,
        });
    }

    const text = (
        name: 'display_name' | 'phone' | 'district' | 'town' | 'id_number',
        label: string,
        extra: Record<string, unknown> = {},
    ) => (
        <div className="space-y-2">
            <Label htmlFor={`broker-${name}`}>{label}</Label>
            <Input
                id={`broker-${name}`}
                className="min-h-11"
                required
                value={form.data[name]}
                onChange={(event) => form.setData(name, event.target.value)}
                {...extra}
            />
            <InputError message={form.errors[name]} />
        </div>
    );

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
                    'Our team checks your ID and approves every broker before they start.',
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
                ) : waiting ? (
                    <div role="status">
                        <div className="mb-5 flex size-12 items-center justify-center rounded-full bg-accent text-primary">
                            <Clock3 className="size-6" aria-hidden="true" />
                        </div>
                        <h2 id="request-heading" className="text-xl font-bold">
                            Your application is with our team
                        </h2>
                        <p className="mt-3 text-sm leading-relaxed text-gray-600">
                            We will tell you what we decide. You don’t need to
                            apply again.
                        </p>
                        <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                            Reference {application.reference}
                        </p>
                    </div>
                ) : blocked ? (
                    <RequestBlocked reason={blocked} />
                ) : decided && application.status === 'rejected' ? (
                    <div role="status">
                        <h2 id="request-heading" className="text-xl font-bold">
                            Your application was not approved
                        </h2>
                        {application.note && (
                            <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                                {application.note}
                            </p>
                        )}
                        <p className="mt-3 text-sm text-gray-600">
                            Contact support if you have questions.
                        </p>
                    </div>
                ) : (
                    <>
                        <h2 id="request-heading" className="text-xl font-bold">
                            {application?.canResubmit
                                ? 'Update your broker application'
                                : 'Apply to become a broker'}
                        </h2>
                        {application?.note && application.canResubmit && (
                            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                                Our team asked: {application.note}
                            </p>
                        )}
                        {brokerRequest && !application && (
                            <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                                We have your earlier request #{brokerRequest.id}
                                . Brokers now apply with this form; sending it
                                replaces that request.
                            </p>
                        )}
                        <form onSubmit={submit} className="mt-6 space-y-5">
                            {text('display_name', 'Name customers will see')}
                            {text('phone', 'Contact phone', {
                                type: 'tel',
                                autoComplete: 'tel',
                                maxLength: 20,
                                placeholder: 'e.g. +256 7XX XXX XXX',
                            })}
                            <div className="grid gap-4 sm:grid-cols-2">
                                {text('district', 'District')}
                                {text('town', 'Town')}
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
                                    onChange={(event) =>
                                        form.setData('plan', event.target.value)
                                    }
                                    placeholder="e.g. WhatsApp groups, an online shop, market stalls."
                                    className={fieldClass}
                                />
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="broker-id-type">
                                        ID type
                                    </Label>
                                    <select
                                        id="broker-id-type"
                                        value={form.data.id_type}
                                        onChange={(event) =>
                                            form.setData(
                                                'id_type',
                                                event.target.value,
                                            )
                                        }
                                        className={`${fieldClass} min-h-11`}
                                    >
                                        {idTypes.map((type) => (
                                            <option
                                                key={type.value}
                                                value={type.value}
                                            >
                                                {type.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {text('id_number', 'ID number', {
                                    autoComplete: 'off',
                                    maxLength: 40,
                                })}
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="broker-id-front">
                                    Photo of the front of your ID
                                    {application?.canResubmit && (
                                        <span className="font-normal text-gray-500">
                                            {' '}
                                            (only if it has changed)
                                        </span>
                                    )}
                                </Label>
                                <input
                                    id="broker-id-front"
                                    type="file"
                                    accept="image/jpeg,image/png,application/pdf"
                                    required={!application?.canResubmit}
                                    onChange={(event) =>
                                        form.setData(
                                            'id_front',
                                            event.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="block w-full text-sm"
                                />
                                <p className="text-xs text-gray-500">
                                    JPG, PNG or PDF, up to 8 MB. Only our
                                    verification team can open it.
                                </p>
                                <InputError message={form.errors.id_front} />
                            </div>
                            <label className="flex items-start gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data.terms}
                                    onChange={(event) =>
                                        form.setData(
                                            'terms',
                                            event.target.checked,
                                        )
                                    }
                                    className="mt-0.5 h-4 w-4"
                                    required
                                />
                                I confirm these details are true and I accept
                                the broker terms.
                            </label>
                            <InputError
                                message={
                                    form.errors.terms ??
                                    (form.errors as Record<string, string>)
                                        .application
                                }
                            />
                            <Button
                                type="submit"
                                loading={form.processing}
                                className="min-h-11 w-full"
                            >
                                {!form.processing && (
                                    <CheckCircle2 aria-hidden="true" />
                                )}
                                {form.processing
                                    ? 'Sending…'
                                    : 'Send application'}
                            </Button>
                        </form>
                    </>
                )}
            </AccessRequestPage>
        </>
    );
}
