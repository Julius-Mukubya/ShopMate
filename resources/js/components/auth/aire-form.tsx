import { Eye, EyeOff, Lock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';

// The same pill fields and blue button as the sign-in and sign-up page, for
// the forgot password, reset password and similar pages.

/** 52px tall and 16px text, so phones do not zoom into the field. */
export const pillInput = (invalid = false) =>
    `h-13 w-full rounded-full border bg-white pr-4 pl-12 text-base text-ink shadow-sm placeholder:text-muted-ink/80 focus:ring-2 focus:outline-none read-only:bg-page read-only:text-muted-ink ${
        invalid
            ? 'border-danger focus:border-danger focus:ring-danger/20'
            : 'border-line focus:border-brand focus:ring-brand/20'
    }`;

export const accentLink =
    'font-semibold text-[#0b6fd8] underline-offset-2 hover:underline';

export const primaryButton =
    'flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#1a8cf5] to-[#0b6fd8] text-lg font-semibold text-white shadow-md shadow-[#0b6fd8]/25 hover:brightness-95 disabled:opacity-60';

export const secondaryButton =
    'flex h-13 w-full items-center justify-center gap-2 rounded-full border border-line bg-white text-base font-semibold text-brand shadow-sm hover:bg-brand-light disabled:opacity-60';

/** The page title, the same as "Sign In" and "Create Account". */
export function AuthHeading({
    title,
    description,
}: {
    title: string;
    description?: string;
}) {
    return (
        <>
            <h1 className="mt-4 text-center text-[1.75rem] leading-tight font-bold tracking-tight text-brand sm:text-3xl">
                {title}
            </h1>
            {description && (
                <p className="mt-2 text-center text-[15px] text-muted-ink">
                    {description}
                </p>
            )}
        </>
    );
}

/** A pill field with a leading icon. The label is read by screen readers only. */
export function PillField({
    id,
    label,
    icon: Icon,
    error,
    children,
}: {
    id: string;
    label: string;
    icon: LucideIcon;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div>
            <label htmlFor={id} className="sr-only">
                {label}
            </label>
            <div className="relative">
                <Icon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-4.5 h-5 w-5 -translate-y-1/2 text-[#3b4a6b]"
                />
                {children}
            </div>
            {error && (
                <p role="alert" className="mt-1.5 text-sm text-danger">
                    {error}
                </p>
            )}
        </div>
    );
}

/** A password field with the lock icon and a show/hide button. */
export function PillPassword({
    id,
    label,
    error,
    ...props
}: Omit<ComponentProps<'input'>, 'type' | 'className'> & {
    id: string;
    label: string;
    error?: string;
}) {
    const [visible, setVisible] = useState(false);

    return (
        <PillField id={id} label={label} icon={Lock} error={error}>
            <input
                id={id}
                type={visible ? 'text' : 'password'}
                aria-invalid={error ? true : undefined}
                className={`${pillInput(Boolean(error))} pr-12`}
                {...props}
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
        </PillField>
    );
}
