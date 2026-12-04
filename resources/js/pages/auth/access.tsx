import { Head, router, useForm } from '@inertiajs/react';
import { usePasskeyVerify } from '@laravel/passkeys/react';
import { Eye, EyeOff, Lock, Mail, ShoppingCart, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent, ReactNode } from 'react';
import AireAuthShell from '@/components/auth/aire-auth-shell';
import type { Community } from '@/components/auth/auth-shell';
import { useAccount } from '@/components/navigation/account-links';
import { Spinner } from '@/components/ui/spinner';
import { support } from '@/data/footer-content';

type Mode = 'signin' | 'signup';
type Method = 'phone' | 'email';

type Props = {
    mode: Mode;
    status?: string | null;
    canResetPassword: boolean;
    phoneEnabled: boolean;
    googleEnabled: boolean;
    passwordRules: string;
    community: Community | null;
};

const URLS: Record<Mode, string> = { signin: '/login', signup: '/signup' };
const RESEND_SECONDS = 30;

// 48px tall and 16px text, so phones do not zoom into the field.
const inputClass = (invalid: boolean) =>
    `h-13 w-full rounded-full border bg-white pr-4 pl-12 text-base text-ink shadow-sm placeholder:text-muted-ink/80 focus:ring-2 focus:outline-none ${
        invalid
            ? 'border-danger focus:border-danger focus:ring-danger/20'
            : 'border-line focus:border-brand focus:ring-brand/20'
    }`;
const accentLink =
    'font-semibold text-[#0b6fd8] underline-offset-2 hover:underline';
const primaryButton =
    'flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#1a8cf5] to-[#0b6fd8] text-lg font-semibold text-white shadow-md shadow-[#0b6fd8]/25 hover:brightness-95 disabled:opacity-60';

/** "+256 7xx xxx xxx": nine digits starting with 7, as the server checks. */
const phoneDigits = (value: string) => {
    let digits = value.replace(/\D/g, '');
    if (digits.startsWith('256')) {
        digits = digits.slice(3);
    }
    return digits.replace(/^0+/, '');
};
/** "772123456" → "772 123 456". */
const spacedPhone = (value: string) =>
    phoneDigits(value).replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');
const validPhone = (value: string) => /^7\d{8}$/.test(phoneDigits(value));
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Reads "minlength: 12;" from the server's password rules. */
const minLength = (rules: string) =>
    Number(/minlength:\s*(\d+)/.exec(rules)?.[1] ?? 8);

/** 0 = nothing typed, 1 = too short, 2 = long enough, 3 = strong. */
function strength(password: string, min: number) {
    if (password === '') {
        return 0;
    }
    if (password.length < min) {
        return 1;
    }
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) =>
        re.test(password),
    ).length;
    return kinds >= 3 && password.length >= Math.max(min, 10) ? 3 : 2;
}

/** Shows an error once the field has been left, or when the server sends one. */
function useTouched() {
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    return {
        touched,
        leave: (field: string) =>
            setTouched((current) => ({ ...current, [field]: true })),
        touchAll: (fields: string[]) =>
            setTouched(Object.fromEntries(fields.map((f) => [f, true]))),
        reset: () => setTouched({}),
    };
}

function FieldError({ id, message }: { id: string; message?: string }) {
    return message ? (
        <p id={id} role="alert" className="mt-1.5 text-sm text-danger">
            {message}
        </p>
    ) : null;
}

/** A pill field with a leading icon. The label is read by screen readers only. */
function Field({
    id,
    label,
    error,
    aside,
    icon: Icon,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    aside?: ReactNode;
    icon?: LucideIcon;
    children: ReactNode;
}) {
    return (
        <div>
            <label htmlFor={id} className="sr-only">
                {label}
            </label>
            <div className="relative">
                {Icon && (
                    <Icon
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-4.5 h-5 w-5 -translate-y-1/2 text-[#3b4a6b]"
                    />
                )}
                {children}
            </div>
            <FieldError id={`${id}-error`} message={error} />
            {aside && <div className="mt-2 text-right text-sm">{aside}</div>}
        </div>
    );
}

function PasswordBox({
    id,
    value,
    onChange,
    onBlur,
    invalid,
    autoComplete,
    passwordRules,
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onBlur: () => void;
    invalid: boolean;
    autoComplete: string;
    passwordRules?: string;
}) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="relative">
            <Lock
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4.5 h-5 w-5 -translate-y-1/2 text-[#3b4a6b]"
            />
            <input
                id={id}
                type={visible ? 'text' : 'password'}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onBlur={onBlur}
                autoComplete={autoComplete}
                placeholder="Password"
                {...(passwordRules ? { passwordrules: passwordRules } : {})}
                aria-invalid={invalid}
                aria-describedby={invalid ? `${id}-error` : undefined}
                className={`${inputClass(invalid)} pr-12`}
            />
            <button
                type="button"
                onClick={() => setVisible((shown) => !shown)}
                aria-label={visible ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted-ink hover:text-ink"
            >
                {visible ? (
                    <EyeOff aria-hidden="true" className="h-5 w-5" />
                ) : (
                    <Eye aria-hidden="true" className="h-5 w-5" />
                )}
            </button>
        </div>
    );
}

function StrengthBar({ level }: { level: number }) {
    const labels = ['', 'Too short', 'Good', 'Strong'];
    const colours = ['bg-line', 'bg-danger', 'bg-amber-500', 'bg-success'];

    return (
        <div className="mt-2 flex items-center gap-3" aria-live="polite">
            <div className="grid flex-1 grid-cols-3 gap-1.5" aria-hidden="true">
                {[1, 2, 3].map((step) => (
                    <span
                        key={step}
                        className={`h-1.5 rounded-full ${level >= step ? colours[level] : 'bg-line'}`}
                    />
                ))}
            </div>
            {level > 0 && (
                <p className="w-16 shrink-0 text-right text-xs text-muted-ink">
                    {labels[level]}
                </p>
            )}
        </div>
    );
}

/** Six boxes for the SMS code; typing moves along, pasting fills them all. */
function CodeBoxes({
    value,
    onChange,
    invalid,
}: {
    value: string;
    onChange: (value: string) => void;
    invalid: boolean;
}) {
    const boxes = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => boxes.current[0]?.focus(), []);

    const set = (index: number, digit: string) => {
        const digits = value.padEnd(6, ' ').split('');
        digits[index] = digit || ' ';
        onChange(digits.join('').trimEnd());
    };

    const paste = (event: ClipboardEvent<HTMLInputElement>) => {
        const digits = event.clipboardData.getData('text').replace(/\D/g, '');
        if (digits.length > 0) {
            event.preventDefault();
            onChange(digits.slice(0, 6));
            boxes.current[Math.min(digits.length, 5)]?.focus();
        }
    };

    const key = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Backspace' && !value[index] && index > 0) {
            boxes.current[index - 1]?.focus();
        }
    };

    return (
        <div
            className="grid grid-cols-6 gap-2"
            role="group"
            aria-label="6-digit code"
        >
            {Array.from({ length: 6 }, (_, index) => (
                <input
                    key={index}
                    ref={(element) => {
                        boxes.current[index] = element;
                    }}
                    value={value[index]?.trim() ?? ''}
                    onChange={(event) => {
                        const digit = event.target.value
                            .replace(/\D/g, '')
                            .slice(-1);
                        set(index, digit);
                        if (digit && index < 5) {
                            boxes.current[index + 1]?.focus();
                        }
                    }}
                    onKeyDown={(event) => key(index, event)}
                    onPaste={paste}
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={1}
                    aria-label={`Digit ${index + 1}`}
                    aria-invalid={invalid}
                    className={`h-14 w-full rounded-lg border bg-white text-center text-xl font-semibold text-ink focus:ring-2 focus:outline-none ${
                        invalid
                            ? 'border-danger focus:ring-danger/20'
                            : 'border-line focus:border-brand focus:ring-brand/20'
                    }`}
                />
            ))}
        </div>
    );
}

/** Google's own sign-in button style: white, grey outline, the "G" mark. */
function GoogleButton({ label }: { label: string }) {
    return (
        <a
            href="/auth/google/redirect"
            className="flex h-13 w-full items-center justify-center gap-3 rounded-full border border-line bg-white text-base font-medium text-ink shadow-sm hover:bg-page"
        >
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
            </svg>
            {label}
        </a>
    );
}

function Divider({ label }: { label: string }) {
    return (
        <div className="my-5 flex items-center gap-4 text-base text-ink">
            <span className="h-px flex-1 bg-line" />
            {label}
            <span className="h-px flex-1 bg-line" />
        </div>
    );
}

function Segmented<T extends string>({
    label,
    value,
    options,
    onChange,
    size = 'large',
}: {
    label: string;
    value: T;
    options: { value: T; label: string }[];
    onChange: (value: T) => void;
    size?: 'large' | 'small';
}) {
    return (
        <div
            role="tablist"
            aria-label={label}
            className={`grid grid-cols-2 rounded-xl bg-ink/[0.06] p-1 ${size === 'large' ? '' : 'mb-4'}`}
        >
            {options.map((option) => {
                const active = option.value === value;
                return (
                    <button
                        key={option.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChange(option.value)}
                        className={`rounded-lg font-semibold transition-colors ${size === 'large' ? 'h-11 text-[15px]' : 'h-9 text-sm'} ${
                            active
                                ? 'bg-white text-ink shadow-sm'
                                : 'text-muted-ink hover:text-ink'
                        }`}
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}

export default function Access({
    mode: initialMode,
    status,
    canResetPassword,
    phoneEnabled,
    googleEnabled,
    passwordRules,
}: Props) {
    const { cartCount } = useAccount();
    const [mode, setMode] = useState<Mode>(initialMode);
    const [method, setMethod] = useState<Method>(
        phoneEnabled ? 'phone' : 'email',
    );
    // Phone flow: type the number, then the code from the SMS.
    const [step, setStep] = useState<'number' | 'code'>('number');
    const [resendIn, setResendIn] = useState(0);
    const { touched, leave, touchAll, reset } = useTouched();
    const min = minLength(passwordRules);
    const signup = mode === 'signup';

    const form = useForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        code: '',
        remember: true,
    });
    const { data, errors, processing } = form;

    const passkey = usePasskeyVerify({
        onSuccess: (response) =>
            router.visit(response.redirect ?? '/dashboard'),
    });

    useEffect(() => {
        if (resendIn <= 0) {
            return;
        }
        const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [resendIn]);

    // Switching keeps the shopper on this page; the address follows along.
    const switchMode = (next: Mode) => {
        setMode(next);
        setStep('number');
        form.clearErrors();
        reset();
        window.history.replaceState(window.history.state, '', URLS[next]);
    };
    const switchMethod = (next: Method) => {
        setMethod(next);
        setStep('number');
        form.clearErrors();
        reset();
    };

    // What is wrong with each field, checked as soon as it is left.
    const problems: Record<string, string | undefined> = {
        name:
            signup && data.name.trim().length < 2
                ? 'Enter your full name.'
                : undefined,
        email:
            method === 'email' && !validEmail(data.email.trim())
                ? 'Enter an email address like you@example.com.'
                : undefined,
        phone:
            method === 'phone' && !validPhone(data.phone)
                ? 'Enter your mobile number, e.g. 772 123 456.'
                : undefined,
        password:
            method === 'email' || signup
                ? data.password === ''
                    ? 'Enter a password.'
                    : signup && data.password.length < min
                      ? `Use at least ${min} characters.`
                      : undefined
                : undefined,
    };
    const errorFor = (field: keyof typeof errors) =>
        errors[field] ?? (touched[field] ? problems[field] : undefined);

    const fields = [
        ...(signup ? ['name'] : []),
        method === 'phone' ? 'phone' : 'email',
        ...(method === 'email' || signup ? ['password'] : []),
    ];
    const blocked = () => {
        touchAll(fields);
        return fields.some((field) => problems[field] !== undefined);
    };

    const options = { preserveScroll: true, preserveState: true };
    const purpose = signup ? 'register' : 'login';

    const sendCode = () => {
        form.transform((d) => ({ phone: d.phone, purpose }));
        form.post('/auth/phone/code', {
            ...options,
            onSuccess: () => {
                setStep('code');
                setResendIn(RESEND_SECONDS);
                form.setData('code', '');
            },
        });
    };

    const verifyCode = (code: string) => {
        form.transform((d) =>
            signup
                ? { name: d.name, phone: d.phone, password: d.password, code }
                : { phone: d.phone, code, remember: d.remember },
        );
        form.post(
            signup ? '/auth/phone/register' : '/auth/phone/login',
            options,
        );
    };

    const submit = () => {
        if (blocked()) {
            return;
        }
        if (method === 'phone') {
            sendCode();
            return;
        }
        if (signup) {
            form.transform((d) => ({
                name: d.name,
                email: d.email,
                password: d.password,
            }));
            form.post('/register', options);
        } else {
            form.transform((d) => ({
                email: d.email,
                password: d.password,
                remember: d.remember ? 'on' : '',
            }));
            form.post('/login', {
                ...options,
                onFinish: () => form.setData('password', ''),
            });
        }
    };

    const nameField = signup && (
        <Field id="name" label="Full name" icon={User} error={errorFor('name')}>
            <input
                id="name"
                value={data.name}
                onChange={(e) => form.setData('name', e.target.value)}
                onBlur={() => leave('name')}
                autoComplete="name"
                placeholder="Full name"
                aria-invalid={Boolean(errorFor('name'))}
                aria-describedby={errorFor('name') ? 'name-error' : undefined}
                className={inputClass(Boolean(errorFor('name')))}
            />
        </Field>
    );

    const passwordField = (method === 'email' || signup) && (
        <Field
            id="password"
            label="Password"
            error={errorFor('password')}
            aside={
                !signup &&
                canResetPassword && (
                    <a
                        href="/forgot-password"
                        className={`text-sm ${accentLink}`}
                    >
                        Forgot password?
                    </a>
                )
            }
        >
            <PasswordBox
                id="password"
                value={data.password}
                onChange={(value) => form.setData('password', value)}
                onBlur={() => leave('password')}
                invalid={Boolean(errorFor('password'))}
                autoComplete={signup ? 'new-password' : 'current-password'}
                passwordRules={signup ? passwordRules : undefined}
            />
            {signup && data.password !== '' && (
                <StrengthBar level={strength(data.password, min)} />
            )}
        </Field>
    );

    const title = signup ? 'Create Account' : 'Sign In';

    return (
        <AireAuthShell>
            <Head title={signup ? 'Create an account' : 'Sign in'} />

            <h1 className="mt-4 text-center text-[1.75rem] leading-tight font-bold tracking-tight text-brand sm:text-3xl">
                {title}
            </h1>

            {status && status !== 'code-sent' && (
                <p
                    role="status"
                    className="mt-4 rounded-lg bg-green-50 px-3 py-2.5 text-sm font-medium text-green-800"
                >
                    {status}
                </p>
            )}

            {/* Guests can fill a cart; it moves to the account on sign in. */}
            {cartCount > 0 && (
                <p className="mt-4 flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                    <ShoppingCart
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0"
                    />
                    {cartCount === 1
                        ? 'The item in your cart will be kept.'
                        : `The ${cartCount} items in your cart will be kept.`}
                </p>
            )}

            <div className="mt-6">
                {phoneEnabled && step === 'number' && (
                    <Segmented
                        label="Use your phone or email"
                        size="small"
                        value={method}
                        onChange={switchMethod}
                        options={[
                            { value: 'phone', label: 'Phone' },
                            { value: 'email', label: 'Email' },
                        ]}
                    />
                )}

                <form
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (step === 'code') {
                            verifyCode(data.code);
                        } else {
                            submit();
                        }
                    }}
                    className="space-y-4"
                >
                    {step === 'code' ? (
                        <div>
                            <p className="text-[15px] text-ink">
                                Enter the 6-digit code we sent to{' '}
                                <span className="font-semibold whitespace-nowrap">
                                    +256 {spacedPhone(data.phone)}
                                </span>
                                .{' '}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep('number');
                                        form.clearErrors();
                                    }}
                                    className={accentLink}
                                >
                                    Change
                                </button>
                            </p>
                            <div className="mt-4">
                                <CodeBoxes
                                    value={data.code}
                                    invalid={Boolean(errors.code)}
                                    onChange={(code) => {
                                        form.setData('code', code);
                                        // Six digits in: check it straight away.
                                        if (/^\d{6}$/.test(code)) {
                                            verifyCode(code);
                                        }
                                    }}
                                />
                                <FieldError
                                    id="code-error"
                                    message={errors.code ?? errors.phone}
                                />
                            </div>
                            <p className="mt-3 text-sm text-muted-ink">
                                {resendIn > 0 ? (
                                    `Resend in ${resendIn}s`
                                ) : (
                                    <button
                                        type="button"
                                        onClick={sendCode}
                                        disabled={processing}
                                        className={accentLink}
                                    >
                                        Resend code
                                    </button>
                                )}
                            </p>
                        </div>
                    ) : (
                        <>
                            {nameField}
                            {method === 'phone' ? (
                                <Field
                                    id="phone"
                                    label="Mobile number"
                                    error={errorFor('phone')}
                                >
                                    <div className="relative">
                                        <span className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-base font-medium text-ink">
                                            +256
                                        </span>
                                        <input
                                            id="phone"
                                            type="tel"
                                            inputMode="tel"
                                            value={data.phone}
                                            onChange={(e) =>
                                                form.setData(
                                                    'phone',
                                                    e.target.value,
                                                )
                                            }
                                            onBlur={() => leave('phone')}
                                            autoComplete="tel-national"
                                            placeholder="772 123 456"
                                            aria-invalid={Boolean(
                                                errorFor('phone'),
                                            )}
                                            aria-describedby={
                                                errorFor('phone')
                                                    ? 'phone-error'
                                                    : undefined
                                            }
                                            className={`${inputClass(Boolean(errorFor('phone')))} pl-[4.5rem]`}
                                        />
                                    </div>
                                </Field>
                            ) : (
                                <Field
                                    id="email"
                                    label="Email address"
                                    icon={Mail}
                                    error={errorFor('email')}
                                >
                                    <input
                                        id="email"
                                        type="email"
                                        inputMode="email"
                                        value={data.email}
                                        onChange={(e) =>
                                            form.setData(
                                                'email',
                                                e.target.value,
                                            )
                                        }
                                        onBlur={() => leave('email')}
                                        autoComplete="email"
                                        placeholder="Email address"
                                        aria-invalid={Boolean(
                                            errorFor('email'),
                                        )}
                                        aria-describedby={
                                            errorFor('email')
                                                ? 'email-error'
                                                : undefined
                                        }
                                        className={inputClass(
                                            Boolean(errorFor('email')),
                                        )}
                                    />
                                </Field>
                            )}
                            {passwordField}
                            {!signup && (
                                <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm text-ink">
                                    <input
                                        type="checkbox"
                                        checked={data.remember}
                                        onChange={(e) =>
                                            form.setData(
                                                'remember',
                                                e.target.checked,
                                            )
                                        }
                                        className="h-5 w-5 rounded border-line accent-brand"
                                    />
                                    Keep me signed in on this device
                                </label>
                            )}
                        </>
                    )}

                    <button
                        type="submit"
                        disabled={processing}
                        className={primaryButton}
                    >
                        {processing && <Spinner />}
                        {step === 'code'
                            ? 'Confirm code'
                            : method === 'phone'
                              ? 'Send code'
                              : signup
                                ? 'Sign Up'
                                : 'Sign In'}
                    </button>
                </form>

                {googleEnabled && step === 'number' && (
                    <>
                        <Divider label="or" />
                        <GoogleButton label="Continue with Google" />
                    </>
                )}

                {!signup && passkey.isSupported && step === 'number' && (
                    <p className="mt-3 text-center text-sm">
                        <button
                            type="button"
                            onClick={passkey.verify}
                            disabled={passkey.isLoading}
                            className={accentLink}
                        >
                            {passkey.isLoading
                                ? 'Checking your passkey…'
                                : 'Use a passkey instead'}
                        </button>
                    </p>
                )}
                {passkey.error && (
                    <p
                        role="alert"
                        className="mt-2 text-center text-sm text-danger"
                    >
                        {passkey.error}
                    </p>
                )}

                <p className="mt-6 text-center text-base">
                    {signup
                        ? 'Already have an account? '
                        : 'Don’t have an account? '}
                    <button
                        type="button"
                        onClick={() => switchMode(signup ? 'signin' : 'signup')}
                        className={accentLink}
                    >
                        {signup ? 'Sign In' : 'Sign Up'}
                    </button>
                </p>

                <p className="mt-4 text-center text-xs leading-relaxed text-muted-ink">
                    Only shops you order from see your{' '}
                    {method === 'phone' ? 'number' : 'details'}, for delivery.{' '}
                    {signup && 'By signing up you accept our '}
                    <a href={support('Terms')} className={accentLink}>
                        Terms
                    </a>{' '}
                    {signup ? 'and ' : '· '}
                    <a href={support('Privacy')} className={accentLink}>
                        Privacy
                    </a>
                </p>
            </div>
        </AireAuthShell>
    );
}
