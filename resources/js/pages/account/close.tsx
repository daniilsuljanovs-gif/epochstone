import { useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import Field from '@/components/field';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import PageHead from '@/components/page-head';

export default function CloseAccount() {
    const { site } = usePage().props;
    const form = useForm({ password: '', confirm: false as boolean });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.delete('/account/close', { preserveScroll: true });
    };

    return (
        <>
            <PageHead
                title="Close account"
                description="Close your account. Payment records and invoices are kept for accounting as the law requires."
            />
            <div className="max-w-xl space-y-4 text-sm text-muted-foreground">
                <p>When you close your account:</p>
                <ul className="ml-5 list-disc space-y-1">
                    <li>
                        your profile data (name, phone, date of birth, address)
                        is deleted and you can no longer log in;
                    </li>
                    <li>
                        your remaining {site.coin.name} are lost and are not
                        refunded;
                    </li>
                    <li>
                        records of your payments and invoices are kept,
                        including the billing details on them (name, email,
                        phone, address), because accounting law requires it.
                    </li>
                </ul>
                <form
                    onSubmit={submit}
                    className="space-y-4 rounded-md border border-red-500/40 bg-card p-6"
                >
                    <Field
                        id="password"
                        label="Your password"
                        error={form.errors.password}
                    >
                        <PasswordInput
                            id="password"
                            autoComplete="current-password"
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                        />
                    </Field>
                    <label
                        className="flex items-start gap-3 text-foreground"
                        htmlFor="confirm"
                    >
                        <Checkbox
                            id="confirm"
                            checked={form.data.confirm}
                            onCheckedChange={(v) =>
                                form.setData('confirm', v === true)
                            }
                            className="mt-0.5"
                        />
                        <span>
                            I understand that closing the account cannot be
                            undone.
                        </span>
                    </label>
                    <InputError message={form.errors.confirm} />
                    <Button
                        type="submit"
                        variant="destructive"
                        disabled={form.processing || !form.data.confirm}
                    >
                        Close my account
                    </Button>
                </form>
            </div>
        </>
    );
}

CloseAccount.layout = { title: 'Close account' };
