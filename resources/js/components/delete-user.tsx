import { Form } from '@inertiajs/react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export default function DeleteUser({
    deletionBlock = null,
    closureBlock = null,
}: {
    /** Why the server will refuse deletion, or null when it is allowed. */
    deletionBlock?: string | null;
    /** Why the account cannot be closed either, or null when it can. */
    closureBlock?: string | null;
}) {
    const passwordInput = useRef<HTMLInputElement>(null);

    return (
        <div className="space-y-6">
            <Heading
                variant="small"
                title="Delete account"
                description="Delete your account and all of its resources"
            />
            {deletionBlock !== null ? (
                <div
                    className="rounded-lg border border-border bg-muted p-4 text-sm text-foreground"
                    data-test="delete-user-blocked"
                >
                    {deletionBlock}
                    <CloseAccount closureBlock={closureBlock} />
                </div>
            ) : (
                <div className="space-y-4 rounded-lg border border-red-100 bg-red-50 p-4 dark:border-red-200/10 dark:bg-red-700/10">
                    <div className="relative space-y-0.5 text-red-600 dark:text-red-100">
                        <p className="font-medium">Warning</p>
                        <p className="text-sm">
                            Please proceed with caution, this cannot be undone.
                        </p>
                    </div>

                    <Dialog>
                        <DialogTrigger asChild>
                            <Button
                                variant="destructive"
                                data-test="delete-user-button"
                            >
                                Delete account
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogTitle>
                                Are you sure you want to delete your account?
                            </DialogTitle>
                            <DialogDescription>
                                Once your account is deleted, all of its
                                resources and data will also be permanently
                                deleted. Please enter your password to confirm
                                you would like to permanently delete your
                                account.
                            </DialogDescription>

                            <Form
                                {...ProfileController.destroy.form()}
                                options={{
                                    preserveScroll: true,
                                }}
                                onError={() => passwordInput.current?.focus()}
                                resetOnSuccess
                                className="space-y-6"
                            >
                                {({
                                    resetAndClearErrors,
                                    processing,
                                    errors,
                                }) => (
                                    <>
                                        <div className="grid gap-2">
                                            <Label
                                                htmlFor="password"
                                                className="sr-only"
                                            >
                                                Password
                                            </Label>

                                            <PasswordInput
                                                id="password"
                                                name="password"
                                                ref={passwordInput}
                                                placeholder="Password"
                                                autoComplete="current-password"
                                            />

                                            <InputError
                                                message={errors.password}
                                            />
                                            <InputError
                                                message={errors.account}
                                            />
                                        </div>

                                        <DialogFooter className="gap-2">
                                            <DialogClose asChild>
                                                <Button
                                                    variant="secondary"
                                                    onClick={() =>
                                                        resetAndClearErrors()
                                                    }
                                                >
                                                    Cancel
                                                </Button>
                                            </DialogClose>

                                            <Button
                                                variant="destructive"
                                                loading={processing}
                                                asChild
                                            >
                                                <button
                                                    type="submit"
                                                    data-test="confirm-delete-user-button"
                                                >
                                                    Delete account
                                                </button>
                                            </Button>
                                        </DialogFooter>
                                    </>
                                )}
                            </Form>
                        </DialogContent>
                    </Dialog>
                </div>
            )}
        </div>
    );
}

/**
 * For accounts with history: closing signs the person out for good and
 * removes their contact details, while orders and payments are kept.
 */
function CloseAccount({ closureBlock }: { closureBlock: string | null }) {
    if (closureBlock !== null) {
        return (
            <p
                className="mt-3 text-muted-foreground"
                data-test="close-user-blocked"
            >
                You can close the account instead once this is sorted:{' '}
                {closureBlock}
            </p>
        );
    }

    return (
        <div className="mt-3 space-y-2">
            <p>
                You can close the account instead. You will be signed out for
                good and your name, email and phone number will be removed. Your
                orders and payments stay on record, as the law requires.
            </p>
            <Dialog>
                <DialogTrigger asChild>
                    <Button variant="destructive" data-test="close-user-button">
                        Close account
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogTitle>Close your account?</DialogTitle>
                    <DialogDescription>
                        This cannot be undone. Enter your password to confirm.
                    </DialogDescription>
                    <Form
                        action="/settings/profile/close"
                        method="post"
                        options={{ preserveScroll: true }}
                        className="space-y-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="close-password">
                                        Password
                                    </Label>
                                    <PasswordInput
                                        id="close-password"
                                        name="password"
                                        autoComplete="current-password"
                                    />
                                    <InputError message={errors.password} />
                                    <InputError message={errors.account} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="close-reason">
                                        Why are you leaving? (optional)
                                    </Label>
                                    <textarea
                                        id="close-reason"
                                        name="reason"
                                        rows={3}
                                        maxLength={500}
                                        className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                                    />
                                </div>
                                <DialogFooter className="gap-2">
                                    <DialogClose asChild>
                                        <Button variant="secondary">
                                            Cancel
                                        </Button>
                                    </DialogClose>
                                    <Button
                                        variant="destructive"
                                        loading={processing}
                                        asChild
                                    >
                                        <button
                                            type="submit"
                                            data-test="confirm-close-user-button"
                                        >
                                            Close account
                                        </button>
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
