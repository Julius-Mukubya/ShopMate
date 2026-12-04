import { Form, Head, Link } from '@inertiajs/react';
import { accentLink, secondaryButton } from '@/components/auth/aire-form';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';

export default function VerifyEmail({ status }: { status?: string }) {
    return (
        <>
            <Head title="Email verification" />

            {status === 'verification-link-sent' && (
                <p
                    role="status"
                    className="mb-4 rounded-2xl bg-green-50 px-4 py-3 text-center text-sm font-medium text-green-700"
                >
                    A new verification link has been sent to the email address
                    you provided during registration.
                </p>
            )}

            <Form
                action="/email/verification-notification"
                method="post"
                className="space-y-5 text-center"
            >
                {({ processing }) => (
                    <>
                        <button
                            type="submit"
                            disabled={processing}
                            aria-busy={processing}
                            className={secondaryButton}
                        >
                            {processing && <Spinner />}
                            Resend verification email
                        </button>

                        <Link
                            href={logout()}
                            className={`${accentLink} block text-[15px]`}
                        >
                            Log out
                        </Link>
                    </>
                )}
            </Form>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Verify Your Email',
    description:
        'Please verify your email address by clicking on the link we just emailed to you.',
};
