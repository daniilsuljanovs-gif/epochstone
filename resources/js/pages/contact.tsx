import { useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import PageHead from '@/components/page-head';

export default function Contact({
    prefill,
}: {
    prefill: { name: string; email: string };
}) {
    const { site } = usePage().props;
    const form = useForm({
        name: prefill.name,
        email: prefill.email,
        subject: '',
        message: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/contact', {
            preserveScroll: true,
            onSuccess: () => form.reset('subject', 'message'),
        });
    };

    return (
        <>
            <PageHead
                title="Contact Us"
                description="Contact support by email or the contact form. Company details and support hours."
            />
            <section className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-2">
                <div>
                    <h1 className="text-5xl uppercase sm:text-6xl">
                        Contact Us
                    </h1>
                    <p className="mt-3 text-muted-foreground">
                        Questions about your account, a payment or the game?
                        Write to us and we will reply within{' '}
                        {site.support.reply_within}.
                    </p>
                    <dl className="mt-6 space-y-3 text-sm">
                        <div>
                            <dt className="text-muted-foreground">Email</dt>
                            <dd>
                                <a
                                    href={`mailto:${site.support.email}`}
                                    className="text-primary underline"
                                >
                                    {site.support.email}
                                </a>
                            </dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">
                                Support hours
                            </dt>
                            <dd>{site.support.hours}</dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">Company</dt>
                            <dd>
                                {site.company.name}
                                <br />
                                Company number: {site.company.number}
                                {site.company.vat && (
                                    <>
                                        <br />
                                        VAT: {site.company.vat}
                                    </>
                                )}
                                <br />
                                {site.company.address}, {site.company.country}
                            </dd>
                        </div>
                    </dl>
                </div>

                <form
                    onSubmit={submit}
                    className="grid gap-4 rounded-md border border-border bg-card p-6"
                    noValidate
                >
                    <Field id="name" label="Your name" error={form.errors.name}>
                        <Input
                            id="name"
                            required
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            autoComplete="name"
                        />
                    </Field>
                    <Field id="email" label="Email" error={form.errors.email}>
                        <Input
                            id="email"
                            type="email"
                            required
                            value={form.data.email}
                            onChange={(e) =>
                                form.setData('email', e.target.value)
                            }
                            autoComplete="email"
                        />
                    </Field>
                    <Field
                        id="subject"
                        label="Subject"
                        error={form.errors.subject}
                    >
                        <Input
                            id="subject"
                            required
                            value={form.data.subject}
                            onChange={(e) =>
                                form.setData('subject', e.target.value)
                            }
                        />
                    </Field>
                    <Field
                        id="message"
                        label="Message"
                        error={form.errors.message}
                    >
                        <textarea
                            id="message"
                            required
                            rows={6}
                            value={form.data.message}
                            onChange={(e) =>
                                form.setData('message', e.target.value)
                            }
                            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                        />
                    </Field>
                    <Button type="submit" disabled={form.processing}>
                        {form.processing && <Spinner />}
                        Send message
                    </Button>
                </form>
            </section>
        </>
    );
}
