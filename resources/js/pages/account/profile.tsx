import { useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import CountrySelect from '@/components/country-select';
import Field from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { profileFieldLabels } from '@/lib/format';
import type { Country } from '@/types';
import PageHead from '@/components/page-head';

type Profile = {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    birth_date: string;
    address_line: string;
    city: string;
    country: string;
    postal_code: string;
};

export default function ProfilePage({
    profile,
    missing,
    countries,
    maxBirthDate,
    returnTo,
}: {
    profile: Profile;
    missing: string[];
    countries: Country[];
    maxBirthDate: string;
    returnTo: string | null;
}) {
    const form = useForm({ ...profile, return_to: returnTo ?? '' });
    const { data, setData, errors } = form;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.patch('/account/profile', { preserveScroll: true });
    };

    const text = (
        field: keyof Profile,
        props: Record<string, unknown> = {},
    ) => (
        <Field
            id={field}
            label={profileFieldLabels[field]}
            error={errors[field]}
        >
            <Input
                id={field}
                required
                value={data[field]}
                onChange={(e) => setData(field, e.target.value)}
                {...props}
            />
        </Field>
    );

    return (
        <>
            <PageHead
                title="Profile & billing"
                description="Edit your personal and billing details used on invoices and at checkout."
            />
            {missing.length > 0 && (
                <div
                    role="alert"
                    className="border-brand-500/40 bg-brand-500/10 text-brand-200 mb-4 rounded-md border p-4 text-sm"
                >
                    Payment is available once these fields are filled in
                    correctly:{' '}
                    {missing.map((f) => profileFieldLabels[f] ?? f).join(', ')}.
                </div>
            )}
            <form onSubmit={submit} className="grid max-w-2xl gap-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                    {text('first_name', { autoComplete: 'given-name' })}
                    {text('last_name', { autoComplete: 'family-name' })}
                </div>
                {text('email', { type: 'email', autoComplete: 'email' })}
                <div className="grid gap-4 sm:grid-cols-2">
                    {text('phone', {
                        type: 'tel',
                        autoComplete: 'tel',
                        placeholder: '+441234567890',
                    })}
                    {text('birth_date', {
                        type: 'date',
                        max: maxBirthDate,
                        autoComplete: 'bday',
                    })}
                </div>
                {text('address_line', { autoComplete: 'street-address' })}
                <div className="grid gap-4 sm:grid-cols-2">
                    {text('city', { autoComplete: 'address-level2' })}
                    {text('postal_code', { autoComplete: 'postal-code' })}
                </div>
                <Field id="country" label="Country" error={errors.country}>
                    <CountrySelect
                        countries={countries}
                        value={data.country}
                        onChange={(v) => setData('country', v)}
                    />
                </Field>
                <div>
                    <Button
                        type="submit"
                        disabled={form.processing}
                        data-test="profile-save"
                    >
                        {form.processing && <Spinner />}
                        {returnTo ? 'Save and return to checkout' : 'Save'}
                    </Button>
                </div>
            </form>
        </>
    );
}

ProfilePage.layout = { title: 'Profile & billing' };
