import { Form, Head, Link } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
};

/** Big enough to tap comfortably on a phone; matches the sign-in page. */
const field = 'h-12 rounded-lg border-line bg-white text-base text-ink';

export default function Register({ passwordRules }: Props) {
    return (
        <>
            <Head title="Create an account" />
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-1.5">
                            <Label htmlFor="name" className="text-ink">
                                Full name
                            </Label>
                            <Input
                                id="name"
                                type="text"
                                required
                                autoFocus
                                autoComplete="name"
                                name="name"
                                placeholder="e.g. Sarah Namuli"
                                className={field}
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="email" className="text-ink">
                                Email address
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                required
                                autoComplete="email"
                                inputMode="email"
                                name="email"
                                placeholder="you@example.com"
                                className={field}
                            />
                            <InputError message={errors.email} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="password" className="text-ink">
                                Password
                            </Label>
                            <PasswordInput
                                id="password"
                                required
                                autoComplete="new-password"
                                name="password"
                                placeholder="Choose a password"
                                passwordrules={passwordRules}
                                className={field}
                            />
                            <InputError message={errors.password} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="password_confirmation"
                                className="text-ink"
                            >
                                Confirm password
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                required
                                autoComplete="new-password"
                                name="password_confirmation"
                                placeholder="Type it again"
                                passwordrules={passwordRules}
                                className={field}
                            />
                            <InputError
                                message={errors.password_confirmation}
                            />
                        </div>

                        <Button
                            type="submit"
                            className="mt-1 h-12 w-full rounded-lg bg-brand text-base font-semibold text-white hover:bg-brand-hover"
                            data-test="register-user-button"
                        >
                            {processing && <Spinner />}
                            Create account
                        </Button>
                    </>
                )}
            </Form>

            <div className="mt-6 border-t border-line pt-5 text-center">
                <p className="text-sm text-muted-ink">
                    Already have an account?
                </p>
                <Link
                    href={login()}
                    className="mt-2 flex h-12 w-full items-center justify-center rounded-lg border border-brand text-base font-semibold text-brand hover:bg-brand-light"
                >
                    Sign in
                </Link>
            </div>
        </>
    );
}

Register.layout = {
    title: 'Create an account',
    description: 'Shop from local stores, track orders and save items.',
};
