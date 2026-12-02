import { Form, Head, Link } from '@inertiajs/react';
import { ShoppingCart } from 'lucide-react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useAccount } from '@/components/navigation/account-links';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

/** Big enough to tap comfortably on a phone. */
const field = 'h-12 rounded-lg border-line bg-white text-base text-ink';

export default function Login({ status, canResetPassword }: Props) {
    const { cartCount } = useAccount();

    return (
        <>
            <Head title="Sign in" />

            {status && (
                <p
                    role="status"
                    className="mb-5 rounded-lg bg-green-50 px-3 py-2.5 text-sm font-medium text-green-700"
                >
                    {status}
                </p>
            )}

            {/* Guests can fill a cart; it moves to the account on sign in. */}
            {cartCount > 0 && (
                <p className="mb-5 flex items-center gap-2 rounded-lg bg-brand-light px-3 py-2.5 text-sm text-brand-hover">
                    <ShoppingCart
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0"
                    />
                    The {cartCount === 1 ? 'item' : `${cartCount} items`} in
                    your cart will be kept when you sign in.
                </p>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-1.5">
                            <Label htmlFor="email" className="text-ink">
                                Email address
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoFocus
                                autoComplete="email"
                                inputMode="email"
                                placeholder="you@example.com"
                                className={field}
                            />
                            <InputError message={errors.email} />
                        </div>

                        <div className="grid gap-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password" className="text-ink">
                                    Password
                                </Label>
                                {canResetPassword && (
                                    <Link
                                        href={request()}
                                        className="text-sm font-medium text-brand hover:underline"
                                    >
                                        Forgot password?
                                    </Link>
                                )}
                            </div>
                            <PasswordInput
                                id="password"
                                name="password"
                                required
                                autoComplete="current-password"
                                placeholder="Your password"
                                className={field}
                            />
                            <InputError message={errors.password} />
                        </div>

                        <label
                            htmlFor="remember"
                            className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm text-ink"
                        >
                            <Checkbox id="remember" name="remember" />
                            Keep me signed in on this device
                        </label>

                        <Button
                            type="submit"
                            className="h-12 w-full rounded-lg bg-brand text-base font-semibold text-white hover:bg-brand-hover"
                            disabled={processing}
                            data-test="login-button"
                        >
                            {processing && <Spinner />}
                            Sign in
                        </Button>
                    </>
                )}
            </Form>

            {/* Shown only on devices that support passkeys. */}
            <PasskeyVerify separator="Or" separatorFirst />

            <div className="mt-6 border-t border-line pt-5 text-center">
                <p className="text-sm text-muted-ink">New to ShopMate?</p>
                <Link
                    href={register()}
                    className="mt-2 flex h-12 w-full items-center justify-center rounded-lg border border-brand text-base font-semibold text-brand hover:bg-brand-light"
                >
                    Create an account
                </Link>
            </div>
        </>
    );
}

Login.layout = {
    title: 'Sign in',
    description: 'Track your orders, save items and check out faster.',
};
