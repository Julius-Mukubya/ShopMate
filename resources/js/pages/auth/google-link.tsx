import { Form, Head, Link } from '@inertiajs/react';
import { PillPassword, primaryButton } from '@/components/auth/aire-form';
import { Spinner } from '@/components/ui/spinner';

/** Step two of connecting Google to an account that already exists: prove it is yours. */
export default function GoogleLink({ email }: { email: string }) {
    return (
        <>
            <Head title="Connect Google" />

            <p className="mb-4 text-center text-sm text-ink">
                An Aire account already uses <strong>{email}</strong>. Enter its
                password once to connect your Google account to it.
            </p>

            <Form
                action="/auth/google/link"
                method="post"
                resetOnSuccess={['password']}
                className="space-y-4"
            >
                {({ processing, errors }) => (
                    <>
                        <PillPassword
                            id="password"
                            label="Aire password"
                            name="password"
                            placeholder="Password"
                            autoComplete="current-password"
                            autoFocus
                            error={errors.password}
                        />
                        <button
                            type="submit"
                            disabled={processing}
                            aria-busy={processing}
                            className={primaryButton}
                        >
                            {processing && <Spinner />}
                            Connect and sign in
                        </button>
                    </>
                )}
            </Form>

            <p className="mt-4 text-center text-sm">
                <Link href="/forgot-password" className="text-brand underline">
                    I forgot my password
                </Link>
                {' · '}
                <Link href="/login" className="text-brand underline">
                    Cancel
                </Link>
            </p>
        </>
    );
}

GoogleLink.layout = {
    title: 'Connect Google',
    description: 'Confirm this is your account before we connect it.',
};
