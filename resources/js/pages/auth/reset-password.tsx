import { Form, Head } from '@inertiajs/react';
import { Mail } from 'lucide-react';
import {
    PillField,
    PillPassword,
    pillInput,
    primaryButton,
} from '@/components/auth/aire-form';
import { Spinner } from '@/components/ui/spinner';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
    passwordRules: string;
};

export default function ResetPassword({ token, email, passwordRules }: Props) {
    return (
        <>
            <Head title="Reset password" />

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email })}
                resetOnSuccess={['password', 'password_confirmation']}
                className="space-y-4"
            >
                {({ processing, errors }) => (
                    <>
                        <PillField
                            id="email"
                            label="Email"
                            icon={Mail}
                            error={errors.email}
                        >
                            <input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                readOnly
                                className={pillInput(Boolean(errors.email))}
                            />
                        </PillField>

                        <PillPassword
                            id="password"
                            label="New password"
                            name="password"
                            autoComplete="new-password"
                            autoFocus
                            placeholder="New password"
                            error={errors.password}
                            {...{ passwordrules: passwordRules }}
                        />

                        <PillPassword
                            id="password_confirmation"
                            label="Confirm password"
                            name="password_confirmation"
                            autoComplete="new-password"
                            placeholder="Confirm password"
                            error={errors.password_confirmation}
                            {...{ passwordrules: passwordRules }}
                        />

                        <button
                            type="submit"
                            disabled={processing}
                            aria-busy={processing}
                            className={primaryButton}
                            data-test="reset-password-button"
                        >
                            {processing && <Spinner />}
                            Reset password
                        </button>
                    </>
                )}
            </Form>
        </>
    );
}

ResetPassword.layout = {
    title: 'Reset Password',
    description: 'Please enter your new password below',
};
