import { Form, Head } from '@inertiajs/react';
import { pillInput, primaryButton } from '@/components/auth/aire-form';
import { Spinner } from '@/components/ui/spinner';

/**
 * Every account has one phone number, which belongs to that account alone.
 * People who signed up before it was asked for are sent here once.
 */
export default function PhoneNumber() {
    return (
        <>
            <Head title="Add your phone number" />

            <Form
                method="post"
                action="/phone"
                className="space-y-4"
                disableWhileProcessing
            >
                {({ processing, errors }) => (
                    <>
                        <div>
                            <label htmlFor="phone" className="sr-only">
                                Mobile number
                            </label>
                            <div className="relative">
                                <span className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-base font-medium text-ink">
                                    +256
                                </span>
                                <input
                                    id="phone"
                                    name="phone"
                                    type="tel"
                                    inputMode="tel"
                                    autoComplete="tel-national"
                                    autoFocus
                                    required
                                    placeholder="772 123 456"
                                    aria-invalid={Boolean(errors.phone)}
                                    className={`${pillInput(Boolean(errors.phone))} pl-[4.5rem]`}
                                />
                            </div>
                            {errors.phone && (
                                <p
                                    role="alert"
                                    className="mt-1.5 text-sm text-danger"
                                >
                                    {errors.phone}
                                </p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={processing}
                            aria-busy={processing}
                            className={primaryButton}
                        >
                            {processing && <Spinner />}
                            Save phone number
                        </button>
                    </>
                )}
            </Form>

            <p className="mt-4 text-center text-xs leading-relaxed text-muted-ink">
                One number belongs to one account. Only shops you order from see
                it, for delivery. If you need to change it later, contact
                support.
            </p>
        </>
    );
}

PhoneNumber.layout = {
    title: 'Add your phone number',
    description:
        'We ask every account for a mobile number, as well as an email address.',
};
