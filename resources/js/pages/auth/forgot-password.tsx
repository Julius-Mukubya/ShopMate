import { Form, Head, Link } from '@inertiajs/react';
import { Mail } from 'lucide-react';
import {
    accentLink,
    PillField,
    pillInput,
    primaryButton,
} from '@/components/auth/aire-form';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Forgot password" />

            {status && (
                <p
                    role="status"
                    className="mb-4 rounded-2xl bg-green-50 px-4 py-3 text-center text-sm font-medium text-green-700"
                >
                    {status}
                </p>
            )}

            <Form {...email.form()} className="space-y-4">
                {({ processing, errors }) => (
                    <>
                        <PillField
                            id="email"
                            label="Email address"
                            icon={Mail}
                            error={errors.email}
                        >
                            <input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="off"
                                autoFocus
                                placeholder="Email address"
                                aria-invalid={errors.email ? true : undefined}
                                className={pillInput(Boolean(errors.email))}
                            />
                        </PillField>

                        <button
                            type="submit"
                            disabled={processing}
                            aria-busy={processing}
                            className={primaryButton}
                            data-test="email-password-reset-link-button"
                        >
                            {processing && <Spinner />}
                            Email reset link
                        </button>
                    </>
                )}
            </Form>

            <p className="mt-6 text-center text-[15px] text-ink">
                Remembered it?{' '}
                <Link href={login()} className={accentLink}>
                    Sign In
                </Link>
            </p>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Forgot Password',
    description: 'Enter your email to receive a password reset link',
};
