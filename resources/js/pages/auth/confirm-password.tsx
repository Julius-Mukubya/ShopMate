import { Form, Head } from '@inertiajs/react';
import {
    index as confirmOptions,
    store as confirmStore,
} from '@/actions/Laravel/Passkeys/Http/Controllers/PasskeyConfirmationController';
import { PillPassword, primaryButton } from '@/components/auth/aire-form';
import PasskeyVerify from '@/components/passkey-verify';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/password/confirm';

export default function ConfirmPassword({
    canConfirmWithGoogle = false,
}: {
    canConfirmWithGoogle?: boolean;
}) {
    return (
        <>
            <Head title="Confirm password" />

            {canConfirmWithGoogle && (
                <div className="mb-4 space-y-2">
                    <p className="text-sm text-ink">
                        You signed up with Google, so you may not have a
                        password. Confirm with your Google account instead.
                    </p>
                    <a
                        href="/auth/google/confirm"
                        className="flex h-13 w-full items-center justify-center rounded-full border border-line bg-white text-base font-medium text-ink shadow-sm hover:bg-page focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:outline-none"
                    >
                        Confirm with Google
                    </a>
                </div>
            )}

            <PasskeyVerify
                routes={{
                    options: confirmOptions(),
                    submit: confirmStore(),
                }}
                label="Confirm with passkey"
                loadingLabel="Confirming..."
                separator="Or confirm with password"
            />

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="space-y-4"
            >
                {({ processing, errors }) => (
                    <>
                        <PillPassword
                            id="password"
                            label="Password"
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
                            data-test="confirm-password-button"
                        >
                            {processing && <Spinner />}
                            Confirm password
                        </button>
                    </>
                )}
            </Form>
        </>
    );
}

ConfirmPassword.layout = {
    title: 'Confirm Password',
    description:
        'This is a secure area of the application. Please confirm your password before continuing.',
};
