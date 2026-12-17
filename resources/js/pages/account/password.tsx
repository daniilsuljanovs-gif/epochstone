import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import Field from '@/components/field';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import PageHead from '@/components/page-head';

export default function PasswordPage() {
    const form = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.put('/account/password', {
            preserveScroll: true,
            onFinish: () => form.reset(),
        });
    };

    return (
        <>
            <PageHead
                title="Password"
                description="Change the password of your account."
            />
            <form onSubmit={submit} className="grid max-w-md gap-4">
                <Field
                    id="current_password"
                    label="Current password"
                    error={form.errors.current_password}
                >
                    <PasswordInput
                        id="current_password"
                        autoComplete="current-password"
                        value={form.data.current_password}
                        onChange={(e) =>
                            form.setData('current_password', e.target.value)
                        }
                    />
                </Field>
                <Field
                    id="password"
                    label="New password"
                    error={form.errors.password}
                >
                    <PasswordInput
                        id="password"
                        autoComplete="new-password"
                        value={form.data.password}
                        onChange={(e) =>
                            form.setData('password', e.target.value)
                        }
                    />
                </Field>
                <Field
                    id="password_confirmation"
                    label="Repeat new password"
                    error={form.errors.password_confirmation}
                >
                    <PasswordInput
                        id="password_confirmation"
                        autoComplete="new-password"
                        value={form.data.password_confirmation}
                        onChange={(e) =>
                            form.setData(
                                'password_confirmation',
                                e.target.value,
                            )
                        }
                    />
                </Field>
                <div>
                    <Button type="submit" disabled={form.processing}>
                        {form.processing && <Spinner />}
                        Change password
                    </Button>
                </div>
            </form>
        </>
    );
}

PasswordPage.layout = { title: 'Password' };
