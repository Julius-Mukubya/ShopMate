import { Link, useForm, usePage } from '@inertiajs/react';
import { MessageSquareWarning } from 'lucide-react';
import type { FormEvent } from 'react';
import { buttonClass, Errors, inputClass } from '@/lib/shop';

type Category = { value: string; label: string };

/**
 * "Raise a concern" on the Help Centre. It opens a support ticket that goes to Aire's staff and gives it a reference
 * to follow up with, then shows the ticket. A visitor who is not signed in is asked to sign in first, because the
 * answer is kept on their account.
 */
export default function RaiseConcern({
    categories,
}: {
    categories: Category[];
}) {
    const { auth } = usePage<{ auth?: { user?: { id: number } | null } }>()
        .props;
    const form = useForm({
        category: categories[0]?.value ?? 'other',
        subject: '',
        message: '',
    });

    const send = (event: FormEvent) => {
        event.preventDefault();
        form.post('/support-cases', { preserveScroll: true });
    };

    return (
        <section
            aria-labelledby="raise-concern"
            className="mt-10 rounded-xl border border-gray-200 bg-white p-5 sm:p-6"
        >
            <div className="flex items-start gap-3">
                <MessageSquareWarning
                    aria-hidden="true"
                    className="mt-0.5 h-6 w-6 shrink-0 text-primary"
                />
                <div>
                    <h2 id="raise-concern" className="font-bold text-gray-900">
                        Raise a concern
                    </h2>
                    <p className="text-sm text-gray-600">
                        Tell us what went wrong. Our team reads every one, and
                        you get a reference to follow it up with.
                    </p>
                </div>
            </div>

            {auth?.user ? (
                <form onSubmit={send} className="mt-4 space-y-3">
                    <div>
                        <label
                            htmlFor="concern-category"
                            className="mb-1 block text-xs font-medium"
                        >
                            What is it about?
                        </label>
                        <select
                            id="concern-category"
                            value={form.data.category}
                            onChange={(event) =>
                                form.setData('category', event.target.value)
                            }
                            className={inputClass}
                        >
                            {categories.map((category) => (
                                <option
                                    key={category.value}
                                    value={category.value}
                                >
                                    {category.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label
                            htmlFor="concern-subject"
                            className="mb-1 block text-xs font-medium"
                        >
                            In a few words
                        </label>
                        <input
                            id="concern-subject"
                            value={form.data.subject}
                            maxLength={255}
                            onChange={(event) =>
                                form.setData('subject', event.target.value)
                            }
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="concern-message"
                            className="mb-1 block text-xs font-medium"
                        >
                            Tell us more
                        </label>
                        <textarea
                            id="concern-message"
                            rows={4}
                            maxLength={3000}
                            value={form.data.message}
                            onChange={(event) =>
                                form.setData('message', event.target.value)
                            }
                            className={`${inputClass} min-h-28`}
                        />
                    </div>
                    <Errors errors={form.errors} />
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className={`${buttonClass} min-h-11`}
                        >
                            {form.processing ? 'Sending…' : 'Send concern'}
                        </button>
                        <Link
                            href="/support"
                            className="text-sm font-semibold text-primary hover:underline"
                        >
                            Follow up an earlier concern
                        </Link>
                    </div>
                </form>
            ) : (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Link
                        href="/login"
                        className={`${buttonClass} inline-flex min-h-11 items-center`}
                    >
                        Sign in to raise a concern
                    </Link>
                    <p className="text-sm text-gray-600">
                        We keep your concern and our answers on your account.
                    </p>
                </div>
            )}
        </section>
    );
}
