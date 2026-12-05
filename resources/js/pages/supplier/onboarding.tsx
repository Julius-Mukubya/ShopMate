import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    AtSign,
    Building2,
    CalendarDays,
    Camera,
    Check,
    CheckCircle2,
    Clock3,
    FileText,
    Globe,
    Hash,
    IdCard,
    Image as ImageIcon,
    Landmark,
    Mail,
    MapPin,
    Phone,
    Route,
    Store,
    Tag,
    Trash2,
    Upload,
    User,
    Users,
    XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import AireAuthShell from '@/components/auth/aire-auth-shell';
import {
    accentLink,
    AuthHeading,
    PillField,
    pillInput,
    PillSelect,
    PillTextarea,
    primaryButton,
    secondaryButton,
} from '@/components/auth/aire-form';
import { LOCAL_SPINNER } from '@/components/brand/navigation-spinner';
import { Spinner } from '@/components/ui/spinner';

type DocumentType = {
    type: string;
    label: string;
    hint: string;
    max: number;
    mode: 'required' | 'optional' | 'off';
};

type StoredDocument = {
    id: number;
    type: string;
    name: string;
    isImage: boolean;
    url: string;
};

type Application = {
    reference: string;
    status:
        | 'draft'
        | 'submitted'
        | 'changes_requested'
        | 'approved'
        | 'rejected';
    statusLabel: string;
    editable: boolean;
    currentStep: number;
    reviewNote: string | null;
    submittedAt: string | null;
    decidedAt: string | null;
    logoUrl: string | null;
    shopName: string | null;
    businessPhone: string | null;
    category: string | null;
    operationType: string | null;
    description: string | null;
    businessEmail: string | null;
    socialLinks: Record<string, string | null>;
    district: string | null;
    town: string | null;
    street: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    legalName: string | null;
    dateOfBirth: string | null;
    nationality: string | null;
    relationship: string | null;
    idType: string | null;
    idNumber: string | null;
    isRegistered: boolean | null;
    registeredName: string | null;
    registrationNumber: string | null;
    tin: string | null;
    licences: string | null;
    documents: StoredDocument[];
    timeline: { label: string; note: string | null; at: string | null }[];
    problems: string[];
};

type Props = {
    accessRequired: boolean;
    blocked: string | null;
    legacyRequest: {
        id: number;
        status: string;
        submittedAt: string | null;
    } | null;
    application: Application | null;
    account: {
        name: string;
        email: string;
        phone: string | null;
        phoneVerified: boolean;
        town: string | null;
    };
    categories: { id: string; name: string }[];
    documentTypes: DocumentType[];
    maxUploadMegabytes: number;
    termsVersion: string;
};

const OPERATIONS = [
    { value: 'physical_shop', label: 'Physical shop' },
    { value: 'online', label: 'Online only' },
    { value: 'home_based', label: 'Home-based' },
    { value: 'warehouse', label: 'Warehouse' },
];

const RELATIONSHIPS = [
    { value: 'owner', label: 'Owner' },
    { value: 'partner', label: 'Partner' },
    { value: 'manager', label: 'Manager' },
    { value: 'representative', label: 'Representative' },
];

const ID_TYPES = [
    { value: 'national_id', label: 'National ID' },
    { value: 'passport', label: 'Passport' },
    { value: 'driving_permit', label: 'Driving permit' },
];

const DISTRICTS = [
    'Kampala',
    'Wakiso',
    'Mukono',
    'Entebbe',
    'Jinja',
    'Mbale',
    'Gulu',
    'Lira',
    'Mbarara',
    'Masaka',
    'Fort Portal',
    'Kabale',
    'Arua',
    'Soroti',
    'Hoima',
    'Kasese',
    'Tororo',
    'Iganga',
    'Busia',
    'Masindi',
    'Kamuli',
    'Luwero',
    'Mityana',
    'Mpigi',
    'Kayunga',
    'Bushenyi',
    'Ntungamo',
    'Kisoro',
    'Moroto',
    'Kitgum',
];

const STEPS = ['Business', 'Location', 'Identity', 'Review'];

const SOCIALS: { key: string; label: string; icon: typeof AtSign }[] = [
    { key: 'facebook', label: 'Facebook page', icon: Users },
    { key: 'instagram', label: 'Instagram', icon: AtSign },
    { key: 'tiktok', label: 'TikTok', icon: AtSign },
    { key: 'website', label: 'Website', icon: Globe },
];

const labelOf = (
    list: { value: string; label: string }[],
    value: string | null,
) => list.find((item) => item.value === value)?.label ?? '—';

export default function SupplierOnboarding(props: Props) {
    const { application, account } = props;

    if (props.blocked && application === null) {
        return (
            <Frame>
                <AuthHeading title="Sell on Aire" />
                <Notice tone="warn">{props.blocked}</Notice>
                <Link href="/" className={`${secondaryButton} mt-6`}>
                    Back to shopping
                </Link>
            </Frame>
        );
    }

    if (application !== null && !application.editable) {
        return (
            <Frame>
                <StatusScreen application={application} />
            </Frame>
        );
    }

    return (
        <Frame>
            <Wizard {...props} account={account} />
        </Frame>
    );
}

function Frame({ children }: { children: ReactNode }) {
    return (
        <AireAuthShell wide>
            <Head title="Sell on Aire" />
            {children}
        </AireAuthShell>
    );
}

function Notice({
    tone,
    children,
}: {
    tone: 'info' | 'warn' | 'good' | 'bad';
    children: ReactNode;
}) {
    const colours = {
        info: 'bg-brand-light text-brand',
        warn: 'bg-amber-50 text-amber-800',
        good: 'bg-green-50 text-green-700',
        bad: 'bg-red-50 text-danger',
    }[tone];

    return (
        <p
            role={tone === 'bad' ? 'alert' : 'status'}
            className={`mt-5 rounded-2xl px-4 py-3 text-center text-sm font-medium ${colours}`}
        >
            {children}
        </p>
    );
}

function StepIndicator({ step }: { step: number }) {
    return (
        <ol
            className="mt-5 flex items-center justify-center gap-1.5"
            aria-label="Progress"
        >
            {STEPS.map((name, index) => {
                const number = index + 1;
                const done = number < step;
                const current = number === step;

                return (
                    <li
                        key={name}
                        className="flex items-center gap-1.5"
                        aria-current={current ? 'step' : undefined}
                    >
                        <span
                            className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                                current
                                    ? 'bg-[#0b6fd8] text-white'
                                    : done
                                      ? 'bg-brand-light text-brand'
                                      : 'bg-page text-muted-ink'
                            }`}
                        >
                            {done ? (
                                <Check
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                />
                            ) : (
                                number
                            )}
                            <span className={current ? '' : 'hidden sm:inline'}>
                                {name}
                            </span>
                        </span>
                        {number < STEPS.length && (
                            <span
                                aria-hidden="true"
                                className="h-px w-3 bg-line"
                            />
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="space-y-3">
            <h2 className="mt-2 text-sm font-semibold tracking-wide text-muted-ink uppercase">
                {title}
            </h2>
            {children}
        </div>
    );
}

function Choice({
    value,
    options,
    onChange,
    name,
}: {
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    name: string;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={name}
            className="grid grid-cols-2 gap-2"
        >
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={value === option.value}
                    onClick={() => onChange(option.value)}
                    className={`h-12 rounded-full border px-3 text-sm font-semibold ${
                        value === option.value
                            ? 'border-[#0b6fd8] bg-brand-light text-brand'
                            : 'border-line bg-white text-ink hover:bg-page'
                    }`}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

type FormShape = {
    shop_name: string;
    business_phone: string;
    category: string;
    operation_type: string;
    description: string;
    business_email: string;
    social_links: Record<string, string>;
    logo: File | null;
    remove_logo: boolean;
    district: string;
    town: string;
    street: string;
    address: string;
    latitude: string;
    longitude: string;
    legal_name: string;
    date_of_birth: string;
    nationality: string;
    relationship: string;
    id_type: string;
    id_number: string;
    is_registered: boolean | null;
    registered_name: string;
    registration_number: string;
    tin: string;
    licences: string;
};

const STEP_FIELDS: Record<number, (keyof FormShape)[]> = {
    1: [
        'shop_name',
        'business_phone',
        'category',
        'operation_type',
        'description',
        'business_email',
        'social_links',
        'logo',
        'remove_logo',
    ],
    2: ['district', 'town', 'street', 'address', 'latitude', 'longitude'],
    3: [
        'legal_name',
        'date_of_birth',
        'nationality',
        'relationship',
        'id_type',
        'id_number',
        'is_registered',
        'registered_name',
        'registration_number',
        'tin',
        'licences',
    ],
};

/** Reads a pin from a pasted map link or "0.3476, 32.5825". Null if there is none. */
function readPin(text: string): { lat: string; lng: string } | null {
    const decoded = decodeURIComponent(text.trim());
    const patterns = [
        /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
        /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
        /[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
        /^\s*(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)\s*$/,
    ];

    for (const pattern of patterns) {
        const found = decoded.match(pattern);

        if (found) {
            return { lat: found[1], lng: found[2] };
        }
    }

    return null;
}

function Wizard({
    application,
    account,
    categories,
    documentTypes,
    maxUploadMegabytes,
    accessRequired,
    legacyRequest,
}: Props) {
    const [step, setStep] = useState(() =>
        Math.min(4, Math.max(1, application?.currentStep ?? 1)),
    );
    const social = application?.socialLinks ?? {};

    const form = useForm<FormShape>({
        shop_name: application?.shopName ?? '',
        business_phone: application?.businessPhone ?? account.phone ?? '',
        category: application?.category ?? '',
        operation_type: application?.operationType ?? '',
        description: application?.description ?? '',
        business_email: application?.businessEmail ?? account.email ?? '',
        social_links: {
            facebook: social.facebook ?? '',
            instagram: social.instagram ?? '',
            tiktok: social.tiktok ?? '',
            website: social.website ?? '',
        },
        logo: null,
        remove_logo: false,
        district: application?.district ?? '',
        town: application?.town ?? account.town ?? '',
        street: application?.street ?? '',
        address: application?.address ?? '',
        latitude: application?.latitude?.toString() ?? '',
        longitude: application?.longitude?.toString() ?? '',
        legal_name: application?.legalName ?? account.name ?? '',
        date_of_birth: application?.dateOfBirth ?? '',
        nationality: application?.nationality ?? 'Ugandan',
        relationship: application?.relationship ?? '',
        id_type: application?.idType ?? '',
        id_number: application?.idNumber ?? '',
        is_registered: application?.isRegistered ?? null,
        registered_name: application?.registeredName ?? '',
        registration_number: application?.registrationNumber ?? '',
        tin: application?.tin ?? '',
        licences: application?.licences ?? '',
    });

    const [terms, setTerms] = useState(false);
    const [sending, setSending] = useState(false);
    const [sendErrors, setSendErrors] = useState<Record<string, string>>({});
    const data = form.data;
    const errors = form.errors as Record<string, string | undefined>;

    const set = <K extends keyof FormShape>(key: K, value: FormShape[K]) =>
        form.setData((previous) => ({ ...previous, [key]: value }));

    const save = (number: number, then: () => void) => {
        const keys = STEP_FIELDS[number];
        const hasLogo = number === 1 && data.logo instanceof File;

        form.transform((all) => {
            const picked: Record<string, unknown> = {};

            keys.forEach((key) => {
                if (key === 'logo' && !hasLogo) {
                    return;
                }

                if (key === 'remove_logo' && !all.remove_logo) {
                    return;
                }

                picked[key] = all[key];
            });

            return picked as unknown as FormShape;
        });
        form.clearErrors();
        form.post(`/sell/application/steps/${number}`, {
            forceFormData: hasLogo,
            preserveScroll: true,
            preserveState: true,
            headers: LOCAL_SPINNER,
            onSuccess: () => {
                form.setData('logo', null);
                form.setData('remove_logo', false);
                then();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },
        });
    };

    const go = (to: number) => {
        form.clearErrors();
        setStep(to);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const send = () => {
        setSending(true);
        setSendErrors({});
        router.post(
            '/sell/application/submit',
            { terms },
            {
                headers: LOCAL_SPINNER,
                preserveScroll: true,
                onError: (found) => setSendErrors(found),
                onFinish: () => setSending(false),
            },
        );
    };

    const stepDocuments = documentTypes.filter((doc) => doc.mode !== 'off');
    const operation = data.operation_type;
    const needsPremises =
        operation === 'physical_shop' || operation === 'warehouse';
    const documents = application?.documents ?? [];
    const logoPreview = data.logo
        ? URL.createObjectURL(data.logo)
        : data.remove_logo
          ? null
          : (application?.logoUrl ?? null);

    const applies = (type: string) => {
        switch (type) {
            case 'id_back':
                return data.id_type !== 'passport';
            case 'registration_certificate':
            case 'tin_certificate':
            case 'licence':
                return data.is_registered === true;
            case 'premises_photo':
                return ['physical_shop', 'warehouse', 'home_based'].includes(
                    operation,
                );
            default:
                return true;
        }
    };

    const useMyLocation = () => {
        if (!('geolocation' in navigator)) {
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                set('latitude', position.coords.latitude.toFixed(6));
                set('longitude', position.coords.longitude.toFixed(6));
            },
            () =>
                form.setError(
                    'latitude',
                    'We could not find you. Allow location access, or move outside and try again.',
                ),
            { enableHighAccuracy: true, timeout: 15000 },
        );
    };

    const [pinText, setPinText] = useState('');
    const [pinNote, setPinNote] = useState<string | null>(null);
    const usePastedPin = (text: string) => {
        setPinText(text);

        if (text.trim() === '') {
            setPinNote(null);

            return;
        }

        const pin = readPin(text);

        if (pin) {
            set('latitude', pin.lat);
            set('longitude', pin.lng);
            setPinNote(null);
        } else {
            setPinNote(
                'We could not find a pin in that. Paste the full link from Google Maps, or the coordinates, like 0.3476, 32.5825.',
            );
        }
    };

    const hasPin = data.latitude !== '' && data.longitude !== '';
    const processing = form.processing;

    return (
        <>
            <AuthHeading
                title={
                    application?.status === 'changes_requested'
                        ? 'Update your application'
                        : 'Sell on Aire'
                }
                description={
                    step === 1
                        ? 'Tell us about your business. It takes a few minutes, and we save as you go.'
                        : undefined
                }
            />
            <StepIndicator step={step} />

            {accessRequired && step === 1 && !application && (
                <Notice tone="info">
                    Selling starts with a short application. Your account stays
                    as it is.
                </Notice>
            )}

            {legacyRequest && !application && step === 1 && (
                <Notice tone="info">
                    You asked to sell earlier. This application replaces that
                    request, so please complete it.
                </Notice>
            )}

            {application?.status === 'changes_requested' &&
                application.reviewNote && (
                    <Notice tone="warn">{application.reviewNote}</Notice>
                )}

            {errors.application && (
                <Notice tone="bad">{errors.application}</Notice>
            )}

            <div className="mt-6 space-y-4">
                {step === 1 && (
                    <>
                        <Section title="Your business">
                            <PillField
                                id="shop_name"
                                label="Shop name"
                                icon={Store}
                                error={errors.shop_name}
                            >
                                <input
                                    id="shop_name"
                                    className={pillInput(
                                        Boolean(errors.shop_name),
                                    )}
                                    placeholder="Shop name"
                                    maxLength={120}
                                    value={data.shop_name}
                                    onChange={(event) =>
                                        set('shop_name', event.target.value)
                                    }
                                />
                            </PillField>
                            <PillField
                                id="business_phone"
                                label="Business phone"
                                icon={Phone}
                                error={errors.business_phone}
                            >
                                <input
                                    id="business_phone"
                                    type="tel"
                                    inputMode="tel"
                                    autoComplete="tel"
                                    className={pillInput(
                                        Boolean(errors.business_phone),
                                    )}
                                    placeholder="Business phone, e.g. 0772 123 456"
                                    value={data.business_phone}
                                    onChange={(event) =>
                                        set(
                                            'business_phone',
                                            event.target.value,
                                        )
                                    }
                                />
                            </PillField>
                            <PillSelect
                                id="category"
                                label="Main product category"
                                icon={Tag}
                                error={errors.category}
                                value={data.category}
                                onChange={(value) => set('category', value)}
                                placeholder="Main product category"
                                options={categories.map((category) => ({
                                    value: category.id,
                                    label: category.name,
                                }))}
                            />
                        </Section>

                        <Section title="How do you sell?">
                            <Choice
                                name="How you operate"
                                value={data.operation_type}
                                options={OPERATIONS}
                                onChange={(value) =>
                                    set('operation_type', value)
                                }
                            />
                            {errors.operation_type && (
                                <p role="alert" className="text-sm text-danger">
                                    {errors.operation_type}
                                </p>
                            )}
                        </Section>

                        <Section title="Optional">
                            <div className="flex items-center gap-4">
                                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-page">
                                    {logoPreview ? (
                                        <img
                                            src={logoPreview}
                                            alt="Your logo"
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <ImageIcon
                                            aria-hidden="true"
                                            className="h-7 w-7 text-muted-ink"
                                        />
                                    )}
                                </div>
                                <div className="min-w-0 flex-1 space-y-2">
                                    <label
                                        className={`${secondaryButton} cursor-pointer`}
                                    >
                                        <Upload
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        {logoPreview
                                            ? 'Change logo'
                                            : 'Add your logo'}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="sr-only"
                                            onChange={(event) => {
                                                set(
                                                    'logo',
                                                    event.target.files?.[0] ??
                                                        null,
                                                );
                                                set('remove_logo', false);
                                            }}
                                        />
                                    </label>
                                    {logoPreview && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                set('logo', null);
                                                set('remove_logo', true);
                                            }}
                                            className="text-sm font-medium text-muted-ink hover:text-danger"
                                        >
                                            Remove logo
                                        </button>
                                    )}
                                </div>
                            </div>
                            {errors.logo && (
                                <p role="alert" className="text-sm text-danger">
                                    {errors.logo}
                                </p>
                            )}
                            <PillTextarea
                                id="description"
                                label="What you sell"
                                rows={3}
                                maxLength={1000}
                                placeholder="A short description of what you sell"
                                value={data.description}
                                error={errors.description}
                                onChange={(event) =>
                                    set('description', event.target.value)
                                }
                            />
                            <PillField
                                id="business_email"
                                label="Business email"
                                icon={Mail}
                                error={errors.business_email}
                            >
                                <input
                                    id="business_email"
                                    type="email"
                                    autoComplete="email"
                                    className={pillInput(
                                        Boolean(errors.business_email),
                                    )}
                                    placeholder="Business email"
                                    value={data.business_email}
                                    onChange={(event) =>
                                        set(
                                            'business_email',
                                            event.target.value,
                                        )
                                    }
                                />
                            </PillField>
                            {SOCIALS.map((item) => (
                                <PillField
                                    key={item.key}
                                    id={`social_${item.key}`}
                                    label={item.label}
                                    icon={item.icon}
                                    error={errors[`social_links.${item.key}`]}
                                >
                                    <input
                                        id={`social_${item.key}`}
                                        className={pillInput(
                                            Boolean(
                                                errors[
                                                    `social_links.${item.key}`
                                                ],
                                            ),
                                        )}
                                        placeholder={item.label}
                                        value={
                                            data.social_links[item.key] ?? ''
                                        }
                                        onChange={(event) =>
                                            set('social_links', {
                                                ...data.social_links,
                                                [item.key]: event.target.value,
                                            })
                                        }
                                    />
                                </PillField>
                            ))}
                        </Section>
                    </>
                )}

                {step === 2 && (
                    <>
                        <Section title="Where are you based?">
                            <PillField
                                id="district"
                                label="District or city"
                                icon={Landmark}
                                error={errors.district}
                            >
                                <input
                                    id="district"
                                    list="districts"
                                    autoComplete="address-level1"
                                    className={pillInput(
                                        Boolean(errors.district),
                                    )}
                                    placeholder="District or city"
                                    value={data.district}
                                    onChange={(event) =>
                                        set('district', event.target.value)
                                    }
                                />
                                <datalist id="districts">
                                    {DISTRICTS.map((district) => (
                                        <option
                                            key={district}
                                            value={district}
                                        />
                                    ))}
                                </datalist>
                            </PillField>
                            <PillField
                                id="town"
                                label="Town or area"
                                icon={MapPin}
                                error={errors.town}
                            >
                                <input
                                    id="town"
                                    autoComplete="address-level2"
                                    className={pillInput(Boolean(errors.town))}
                                    placeholder="Town or area"
                                    value={data.town}
                                    onChange={(event) =>
                                        set('town', event.target.value)
                                    }
                                />
                            </PillField>
                            <PillField
                                id="street"
                                label={
                                    needsPremises
                                        ? 'Street'
                                        : 'Street (optional)'
                                }
                                icon={Route}
                                error={errors.street}
                            >
                                <input
                                    id="street"
                                    className={pillInput(
                                        Boolean(errors.street),
                                    )}
                                    placeholder={
                                        needsPremises
                                            ? 'Street'
                                            : 'Street (optional)'
                                    }
                                    value={data.street}
                                    onChange={(event) =>
                                        set('street', event.target.value)
                                    }
                                />
                            </PillField>
                            <PillField
                                id="address"
                                label={
                                    needsPremises
                                        ? 'Business address'
                                        : 'Business address (optional)'
                                }
                                icon={Building2}
                                error={errors.address}
                            >
                                <input
                                    id="address"
                                    className={pillInput(
                                        Boolean(errors.address),
                                    )}
                                    placeholder={
                                        needsPremises
                                            ? 'Building, floor or shop number'
                                            : 'Building, floor or shop number (optional)'
                                    }
                                    value={data.address}
                                    onChange={(event) =>
                                        set('address', event.target.value)
                                    }
                                />
                            </PillField>
                        </Section>

                        <Section title="Pin your location (optional)">
                            <div className="rounded-3xl border border-line bg-white p-4 shadow-sm">
                                <p className="text-sm text-muted-ink">
                                    A pin helps couriers find you. It does not
                                    have to be where you are now: paste a map
                                    link for your shop, or use your location if
                                    you are there.
                                </p>
                                {hasPin ? (
                                    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-green-700">
                                        <span className="flex items-center gap-1.5">
                                            <CheckCircle2
                                                aria-hidden="true"
                                                className="h-4 w-4"
                                            />{' '}
                                            Location saved
                                        </span>
                                        <a
                                            href={`https://www.google.com/maps?q=${data.latitude},${data.longitude}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className={accentLink}
                                        >
                                            View on map
                                        </a>
                                        <button
                                            type="button"
                                            className="text-muted-ink hover:text-danger"
                                            onClick={() => {
                                                set('latitude', '');
                                                set('longitude', '');
                                            }}
                                        >
                                            Clear
                                        </button>
                                    </p>
                                ) : null}
                                <div className="mt-3">
                                    <PillField
                                        id="pin_text"
                                        label="Map link or coordinates"
                                        icon={Globe}
                                        error={pinNote ?? undefined}
                                    >
                                        <input
                                            id="pin_text"
                                            inputMode="url"
                                            className={pillInput(
                                                Boolean(pinNote),
                                            )}
                                            placeholder="Paste a map link or coordinates"
                                            value={pinText}
                                            onChange={(event) =>
                                                usePastedPin(event.target.value)
                                            }
                                        />
                                    </PillField>
                                </div>
                                <button
                                    type="button"
                                    onClick={useMyLocation}
                                    className={`${secondaryButton} mt-3`}
                                >
                                    <MapPin
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                    {hasPin
                                        ? 'Update my location'
                                        : 'Use my current location'}
                                </button>
                                {(errors.latitude || errors.longitude) && (
                                    <p
                                        role="alert"
                                        className="mt-2 text-sm text-danger"
                                    >
                                        {errors.latitude ?? errors.longitude}
                                    </p>
                                )}
                            </div>
                        </Section>
                    </>
                )}

                {step === 3 && (
                    <>
                        <Section title="About you">
                            <PillField
                                id="legal_name"
                                label="Full legal name"
                                icon={User}
                                error={errors.legal_name}
                            >
                                <input
                                    id="legal_name"
                                    autoComplete="name"
                                    className={pillInput(
                                        Boolean(errors.legal_name),
                                    )}
                                    placeholder="Full legal name, as on your ID"
                                    value={data.legal_name}
                                    onChange={(event) =>
                                        set('legal_name', event.target.value)
                                    }
                                />
                            </PillField>
                            <PillField
                                id="date_of_birth"
                                label="Date of birth"
                                icon={CalendarDays}
                                error={errors.date_of_birth}
                            >
                                <input
                                    id="date_of_birth"
                                    type="date"
                                    autoComplete="bday"
                                    className={pillInput(
                                        Boolean(errors.date_of_birth),
                                    )}
                                    value={data.date_of_birth}
                                    onChange={(event) =>
                                        set('date_of_birth', event.target.value)
                                    }
                                />
                            </PillField>
                            <PillField
                                id="nationality"
                                label="Nationality"
                                icon={Globe}
                                error={errors.nationality}
                            >
                                <input
                                    id="nationality"
                                    className={pillInput(
                                        Boolean(errors.nationality),
                                    )}
                                    placeholder="Nationality"
                                    value={data.nationality}
                                    onChange={(event) =>
                                        set('nationality', event.target.value)
                                    }
                                />
                            </PillField>
                            <PillSelect
                                id="relationship"
                                label="Your role in the business"
                                icon={Users}
                                error={errors.relationship}
                                value={data.relationship}
                                onChange={(value) => set('relationship', value)}
                                placeholder="Your role in the business"
                                options={RELATIONSHIPS}
                            />
                            <p className="flex items-center gap-2 px-2 text-sm text-muted-ink">
                                {account.phoneVerified ? (
                                    <>
                                        <CheckCircle2
                                            aria-hidden="true"
                                            className="h-4 w-4 text-green-600"
                                        />
                                        Your phone number is verified.
                                    </>
                                ) : (
                                    <>
                                        <Clock3
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                        Your phone number is not verified yet.
                                        You can still apply.
                                    </>
                                )}
                            </p>
                        </Section>

                        <Section title="Your ID">
                            <PillSelect
                                id="id_type"
                                label="ID type"
                                icon={IdCard}
                                error={errors.id_type}
                                value={data.id_type}
                                onChange={(value) => set('id_type', value)}
                                placeholder="ID type"
                                options={ID_TYPES}
                            />
                            <PillField
                                id="id_number"
                                label="ID number"
                                icon={Hash}
                                error={errors.id_number}
                            >
                                <input
                                    id="id_number"
                                    autoCapitalize="characters"
                                    className={pillInput(
                                        Boolean(errors.id_number),
                                    )}
                                    placeholder="ID number"
                                    value={data.id_number}
                                    onChange={(event) =>
                                        set('id_number', event.target.value)
                                    }
                                />
                            </PillField>
                            <DocumentSlots
                                types={stepDocuments.filter(
                                    (doc) =>
                                        ['id_front', 'id_back'].includes(
                                            doc.type,
                                        ) && applies(doc.type),
                                )}
                                documents={documents}
                                maxMb={maxUploadMegabytes}
                            />
                        </Section>

                        <Section title="Is your business registered?">
                            <Choice
                                name="Registered business"
                                value={
                                    data.is_registered === null
                                        ? ''
                                        : data.is_registered
                                          ? 'yes'
                                          : 'no'
                                }
                                options={[
                                    { value: 'yes', label: 'Yes, registered' },
                                    {
                                        value: 'no',
                                        label: 'No, I trade as an individual',
                                    },
                                ]}
                                onChange={(value) =>
                                    set('is_registered', value === 'yes')
                                }
                            />
                            {errors.is_registered && (
                                <p role="alert" className="text-sm text-danger">
                                    {errors.is_registered}
                                </p>
                            )}
                            {data.is_registered === true && (
                                <>
                                    <PillField
                                        id="registered_name"
                                        label="Registered name"
                                        icon={Building2}
                                        error={errors.registered_name}
                                    >
                                        <input
                                            id="registered_name"
                                            className={pillInput(
                                                Boolean(errors.registered_name),
                                            )}
                                            placeholder="Registered business name"
                                            value={data.registered_name}
                                            onChange={(event) =>
                                                set(
                                                    'registered_name',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </PillField>
                                    <PillField
                                        id="registration_number"
                                        label="Registration number"
                                        icon={Hash}
                                        error={errors.registration_number}
                                    >
                                        <input
                                            id="registration_number"
                                            className={pillInput(
                                                Boolean(
                                                    errors.registration_number,
                                                ),
                                            )}
                                            placeholder="Registration number"
                                            value={data.registration_number}
                                            onChange={(event) =>
                                                set(
                                                    'registration_number',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </PillField>
                                    <PillField
                                        id="tin"
                                        label="TIN (optional)"
                                        icon={FileText}
                                        error={errors.tin}
                                    >
                                        <input
                                            id="tin"
                                            className={pillInput(
                                                Boolean(errors.tin),
                                            )}
                                            placeholder="TIN (optional)"
                                            value={data.tin}
                                            onChange={(event) =>
                                                set('tin', event.target.value)
                                            }
                                        />
                                    </PillField>
                                    <PillTextarea
                                        id="licences"
                                        label="Licences"
                                        rows={2}
                                        maxLength={500}
                                        placeholder="Licences or permits you hold (optional)"
                                        value={data.licences}
                                        error={errors.licences}
                                        onChange={(event) =>
                                            set('licences', event.target.value)
                                        }
                                    />
                                </>
                            )}
                            <DocumentSlots
                                types={stepDocuments.filter(
                                    (doc) =>
                                        [
                                            'registration_certificate',
                                            'tin_certificate',
                                            'licence',
                                        ].includes(doc.type) &&
                                        applies(doc.type),
                                )}
                                documents={documents}
                                maxMb={maxUploadMegabytes}
                            />
                        </Section>

                        <Section title="Your stock and premises">
                            <DocumentSlots
                                types={stepDocuments.filter(
                                    (doc) =>
                                        [
                                            'stock_photo',
                                            'premises_photo',
                                        ].includes(doc.type) &&
                                        applies(doc.type),
                                )}
                                documents={documents}
                                maxMb={maxUploadMegabytes}
                            />
                        </Section>
                    </>
                )}

                {step === 4 && (
                    <Review
                        data={data}
                        categories={categories}
                        documentTypes={stepDocuments.filter((doc) =>
                            applies(doc.type),
                        )}
                        documents={documents}
                        logoUrl={application?.logoUrl ?? null}
                        problems={application?.problems ?? []}
                        edit={go}
                    />
                )}
            </div>

            {step === 4 && (
                <div className="mt-6 space-y-3">
                    <label className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4 text-sm shadow-sm">
                        <input
                            type="checkbox"
                            checked={terms}
                            onChange={(event) => setTerms(event.target.checked)}
                            className="mt-0.5 h-5 w-5 shrink-0 accent-[#0b6fd8]"
                        />
                        <span>
                            I have read and accept the{' '}
                            <Link href="/help" className={accentLink}>
                                supplier terms
                            </Link>
                            , and what I have told Aire is true.
                        </span>
                    </label>
                    {(sendErrors.terms || sendErrors.application) && (
                        <p role="alert" className="px-2 text-sm text-danger">
                            {sendErrors.terms ?? sendErrors.application}
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={send}
                        disabled={
                            sending ||
                            !terms ||
                            (application?.problems.length ?? 0) > 0
                        }
                        className={primaryButton}
                    >
                        {sending && <Spinner />}
                        {application?.status === 'changes_requested'
                            ? 'Send updated application'
                            : 'Send application'}
                    </button>
                </div>
            )}

            {step < 4 && (
                <div className="mt-6">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={() => save(step, () => go(step + 1))}
                        className={primaryButton}
                    >
                        {processing && <Spinner />}
                        Save and continue
                    </button>
                    <button
                        type="button"
                        disabled={processing}
                        onClick={() => save(step, () => router.visit('/'))}
                        className="mx-auto mt-1 block min-h-11 px-4 text-sm font-semibold text-muted-ink hover:text-ink"
                    >
                        Save and finish later
                    </button>
                </div>
            )}

            {step > 1 && (
                <button
                    type="button"
                    onClick={() => go(step - 1)}
                    className="mx-auto flex min-h-11 items-center gap-1.5 px-4 text-sm font-semibold text-muted-ink hover:text-ink"
                >
                    <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back
                </button>
            )}
        </>
    );
}

function DocumentSlots({
    types,
    documents,
    maxMb,
}: {
    types: DocumentType[];
    documents: StoredDocument[];
    maxMb: number;
}) {
    return (
        <>
            {types.map((type) => (
                <DocumentSlot
                    key={type.type}
                    type={type}
                    documents={documents.filter(
                        (document) => document.type === type.type,
                    )}
                    maxMb={maxMb}
                />
            ))}
        </>
    );
}

function DocumentSlot({
    type,
    documents,
    maxMb,
}: {
    type: DocumentType;
    documents: StoredDocument[];
    maxMb: number;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const camera = useRef<HTMLInputElement>(null);
    const picker = useRef<HTMLInputElement>(null);
    const full = documents.length >= type.max;

    const upload = (file: File | undefined) => {
        if (!file) {
            return;
        }

        if (file.size > maxMb * 1024 * 1024) {
            setError(`That file is too large. Keep it under ${maxMb} MB.`);

            return;
        }

        setBusy(true);
        setError(null);
        router.post(
            '/sell/application/documents',
            { type: type.type, file },
            {
                forceFormData: true,
                preserveScroll: true,
                preserveState: true,
                only: ['application'],
                headers: LOCAL_SPINNER,
                onError: (errors) =>
                    setError(errors.file ?? 'That file could not be added.'),
                onFinish: () => setBusy(false),
            },
        );
    };

    const remove = (document: StoredDocument) => {
        setBusy(true);
        router.delete(`/sell/application/documents/${document.id}`, {
            preserveScroll: true,
            preserveState: true,
            only: ['application'],
            headers: LOCAL_SPINNER,
            onFinish: () => setBusy(false),
        });
    };

    return (
        <div className="rounded-3xl border border-line bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">
                        {type.label}
                    </p>
                    <p className="text-sm text-muted-ink">{type.hint}</p>
                </div>
                <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        type.mode === 'required'
                            ? 'bg-brand-light text-brand'
                            : 'bg-page text-muted-ink'
                    }`}
                >
                    {type.mode === 'required' ? 'Needed' : 'Optional'}
                </span>
            </div>

            {documents.length > 0 && (
                <ul className="mt-3 space-y-2">
                    {documents.map((document) => (
                        <li
                            key={document.id}
                            className="flex items-center gap-3 rounded-2xl bg-page p-2"
                        >
                            <a
                                href={document.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-line"
                                aria-label={`Open ${document.name}`}
                            >
                                {document.isImage ? (
                                    <img
                                        src={document.url}
                                        alt=""
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <FileText
                                        aria-hidden="true"
                                        className="h-6 w-6 text-muted-ink"
                                    />
                                )}
                            </a>
                            <span className="min-w-0 flex-1 truncate text-sm text-ink">
                                {document.name}
                            </span>
                            <button
                                type="button"
                                onClick={() => remove(document)}
                                disabled={busy}
                                aria-label={`Remove ${document.name}`}
                                className="flex h-10 w-10 items-center justify-center rounded-full text-muted-ink hover:bg-white hover:text-danger"
                            >
                                <Trash2
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {!full && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => camera.current?.click()}
                        className={secondaryButton}
                    >
                        {busy ? (
                            <Spinner />
                        ) : (
                            <Camera aria-hidden="true" className="h-4 w-4" />
                        )}
                        Take photo
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => picker.current?.click()}
                        className={secondaryButton}
                    >
                        {busy ? (
                            <Spinner />
                        ) : (
                            <Upload aria-hidden="true" className="h-4 w-4" />
                        )}
                        Upload
                    </button>
                    <input
                        ref={camera}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        tabIndex={-1}
                        onChange={(event) => {
                            upload(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                    <input
                        ref={picker}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        tabIndex={-1}
                        onChange={(event) => {
                            upload(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                </div>
            )}
            {error && (
                <p role="alert" className="mt-2 text-sm text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

function Review({
    data,
    categories,
    documentTypes,
    documents,
    logoUrl,
    problems,
    edit,
}: {
    data: FormShape;
    categories: { id: string; name: string }[];
    documentTypes: DocumentType[];
    documents: StoredDocument[];
    logoUrl: string | null;
    problems: string[];
    edit: (step: number) => void;
}) {
    const rows = (items: [string, ReactNode][]) => (
        <dl className="divide-y divide-line">
            {items
                .filter(
                    ([, value]) =>
                        value !== '' && value !== null && value !== undefined,
                )
                .map(([label, value]) => (
                    <div
                        key={label}
                        className="flex justify-between gap-4 py-2 text-sm"
                    >
                        <dt className="shrink-0 text-muted-ink">{label}</dt>
                        <dd className="min-w-0 text-right font-medium break-words text-ink">
                            {value}
                        </dd>
                    </div>
                ))}
        </dl>
    );

    const card = (title: string, step: number, body: ReactNode) => (
        <div className="rounded-3xl border border-line bg-white p-4 shadow-sm">
            <div className="mb-1 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
                <button
                    type="button"
                    onClick={() => edit(step)}
                    className={`${accentLink} min-h-11 px-2 text-sm`}
                >
                    Edit
                </button>
            </div>
            {body}
        </div>
    );

    const socials = SOCIALS.map((item) =>
        data.social_links[item.key]
            ? `${item.label}: ${data.social_links[item.key]}`
            : null,
    ).filter(Boolean);

    return (
        <>
            <h2 className="text-center text-xl font-bold text-brand">
                Check and send
            </h2>
            {problems.length > 0 && (
                <div
                    role="alert"
                    className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800"
                >
                    <p className="font-semibold">A few things are missing</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                        {problems.map((problem) => (
                            <li key={problem}>{problem}</li>
                        ))}
                    </ul>
                </div>
            )}
            {card(
                'Business',
                1,
                <>
                    {logoUrl && (
                        <img
                            src={logoUrl}
                            alt="Your logo"
                            className="my-2 h-14 w-14 rounded-full object-cover"
                        />
                    )}
                    {rows([
                        ['Shop name', data.shop_name],
                        ['Phone', data.business_phone],
                        [
                            'Category',
                            categories.find(
                                (category) => category.id === data.category,
                            )?.name ?? data.category,
                        ],
                        ['Operation', labelOf(OPERATIONS, data.operation_type)],
                        ['Email', data.business_email],
                        ['Description', data.description],
                        ['Social', socials.length ? socials.join(', ') : ''],
                    ])}
                </>,
            )}
            {card(
                'Location',
                2,
                rows([
                    ['District', data.district],
                    ['Town or area', data.town],
                    ['Street', data.street],
                    ['Address', data.address],
                    ['Pin', data.latitude && data.longitude ? 'Saved' : ''],
                ]),
            )}
            {card(
                'Identity and business',
                3,
                <>
                    {rows([
                        ['Legal name', data.legal_name],
                        ['Date of birth', data.date_of_birth],
                        ['Nationality', data.nationality],
                        ['Role', labelOf(RELATIONSHIPS, data.relationship)],
                        [
                            'ID',
                            `${labelOf(ID_TYPES, data.id_type)} · ${data.id_number}`,
                        ],
                        [
                            'Registered',
                            data.is_registered
                                ? 'Yes'
                                : 'No, individual trader',
                        ],
                        ['Registered name', data.registered_name],
                        ['Registration no.', data.registration_number],
                        ['TIN', data.tin],
                        ['Licences', data.licences],
                    ])}
                    <ul className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
                        {documentTypes.map((type) => {
                            const count = documents.filter(
                                (document) => document.type === type.type,
                            ).length;

                            return (
                                <li
                                    key={type.type}
                                    className="flex items-center justify-between gap-3"
                                >
                                    <span className="text-muted-ink">
                                        {type.label}
                                    </span>
                                    <span
                                        className={
                                            count > 0
                                                ? 'font-medium text-green-700'
                                                : type.mode === 'required'
                                                  ? 'font-medium text-danger'
                                                  : 'text-muted-ink'
                                        }
                                    >
                                        {count > 0
                                            ? `${count} added`
                                            : type.mode === 'required'
                                              ? 'Missing'
                                              : 'Skipped'}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </>,
            )}
        </>
    );
}

function StatusScreen({ application }: { application: Application }) {
    const [working, setWorking] = useState(false);
    const tone = {
        submitted: {
            icon: Clock3,
            colour: 'text-brand',
            title: 'Application received',
        },
        approved: {
            icon: CheckCircle2,
            colour: 'text-green-600',
            title: 'You can sell on Aire',
        },
        rejected: {
            icon: XCircle,
            colour: 'text-danger',
            title: 'Not approved',
        },
        changes_requested: {
            icon: FileText,
            colour: 'text-amber-600',
            title: 'We need a little more',
        },
        draft: { icon: Clock3, colour: 'text-brand', title: 'Draft' },
    }[application.status];
    const Icon = tone.icon;

    const post = (url: string) => {
        setWorking(true);
        router.post(
            url,
            {},
            { headers: LOCAL_SPINNER, onFinish: () => setWorking(false) },
        );
    };

    const when = (iso: string | null) =>
        iso
            ? new Date(iso).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
              })
            : '';

    return (
        <>
            <div className="mt-6 flex justify-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-page">
                    <Icon
                        aria-hidden="true"
                        className={`h-8 w-8 ${tone.colour}`}
                    />
                </span>
            </div>
            <AuthHeading title={tone.title} />
            <p className="mt-2 text-center text-sm text-muted-ink">
                Reference{' '}
                <span className="font-mono font-semibold text-ink">
                    {application.reference}
                </span>
                {application.shopName ? ` · ${application.shopName}` : ''}
            </p>

            {application.status === 'submitted' && (
                <Notice tone="info">
                    Our team is checking your details. You will be told here as
                    soon as there is a decision.
                </Notice>
            )}
            {application.reviewNote && (
                <Notice
                    tone={
                        application.status === 'approved'
                            ? 'good'
                            : application.status === 'rejected'
                              ? 'bad'
                              : 'warn'
                    }
                >
                    {application.reviewNote}
                </Notice>
            )}

            {application.timeline.length > 0 && (
                <ol className="mt-6 space-y-4 border-l-2 border-line pl-5">
                    {application.timeline.map((event, index) => (
                        <li
                            key={`${event.label}-${index}`}
                            className="relative"
                        >
                            <span
                                aria-hidden="true"
                                className="absolute top-1.5 -left-[1.6rem] h-2.5 w-2.5 rounded-full bg-[#0b6fd8]"
                            />
                            <p className="text-sm font-semibold text-ink">
                                {event.label}
                            </p>
                            <p className="text-xs text-muted-ink">
                                {when(event.at)}
                            </p>
                            {event.note && (
                                <p className="mt-1 text-sm text-ink">
                                    {event.note}
                                </p>
                            )}
                        </li>
                    ))}
                </ol>
            )}

            <div className="mt-8 space-y-3">
                {application.status === 'approved' && (
                    <Link href="/seller/dashboard" className={primaryButton}>
                        Open Supplier Centre
                    </Link>
                )}
                {application.status === 'rejected' && (
                    <button
                        type="button"
                        disabled={working}
                        onClick={() => post('/sell/application/restart')}
                        className={primaryButton}
                    >
                        {working && <Spinner />}
                        Start a new application
                    </button>
                )}
                <Link href="/" className={secondaryButton}>
                    Back to shopping
                </Link>
            </div>
        </>
    );
}
