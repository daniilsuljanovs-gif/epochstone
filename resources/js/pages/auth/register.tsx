import { Link, useForm, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import CountrySelect from '@/components/country-select';
import Field from '@/components/field';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import type { Country } from '@/types';
import PageHead from '@/components/page-head';

type Props = {
    passwordRules: string;
    passwordHint: string;
    countries: Country[];
    maxBirthDate: string;
};

const steps = ['Account', 'Personal details', 'Address'];

const stepFields: Record<number, string[]> = {
    1: ['email', 'password', 'password_confirmation'],
    2: ['first_name', 'last_name', 'phone', 'birth_date'],
    3: ['address_line', 'city', 'country', 'postal_code', 'terms'],
};

/**
 * Registration in three steps (checklist item 7). Each step is checked by the server
 * (POST /register/step/{n}) before the next one opens; the final submit checks everything again.
 */
export default function Register({
    passwordRules,
    passwordHint,
    countries,
    maxBirthDate,
}: Props) {
    const { site } = usePage().props;
    const [step, setStep] = useState(1);
    const form = useForm({
        email: '',
        password: '',
        password_confirmation: '',
        first_name: '',
        last_name: '',
        phone: '',
        birth_date: '',
        address_line: '',
        city: '',
        country: '',
        postal_code: '',
        terms: false as boolean,
    });
    const { data, setData, errors, processing } = form;

    const goToStepWithError = (errs: Record<string, string>) => {
        for (const s of [1, 2, 3]) {
            if (stepFields[s].some((f) => errs[f])) {
                setStep(s);
                return;
            }
        }
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (step < 3) {
            form.post(`/register/step/${step}`, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    form.clearErrors();
                    setStep(step + 1);
                },
            });
            return;
        }
        form.post('/register', {
            onError: goToStepWithError,
            onFinish: () => form.reset('password', 'password_confirmation'),
        });
    };

    return (
        <>
            <PageHead
                title="Create account"
                description="Create a free account to keep your progress, take part in the weekly board, buy upgrades in the Workshop and top up your balance."
            />

            <ol className="mb-6 flex gap-2" aria-label="Registration steps">
                {steps.map((label, i) => (
                    <li
                        key={label}
                        className={cn(
                            'flex-1 rounded-md border px-2 py-1.5 text-center text-xs',
                            i + 1 === step
                                ? 'border-primary text-foreground'
                                : 'border-border text-muted-foreground',
                            i + 1 < step && 'border-primary/40',
                        )}
                        aria-current={i + 1 === step ? 'step' : undefined}
                    >
                        {i + 1}. {label}
                    </li>
                ))}
            </ol>

            <form onSubmit={submit} className="grid gap-4" noValidate>
                {step === 1 && (
                    <>
                        <Field
                            id="email"
                            label="Email address"
                            error={errors.email}
                        >
                            <Input
                                id="email"
                                type="email"
                                autoComplete="email"
                                autoFocus
                                required
                                value={data.email}
                                onChange={(e) =>
                                    setData('email', e.target.value)
                                }
                                placeholder="email@example.com"
                            />
                        </Field>
                        <Field
                            id="password"
                            label="Password"
                            error={errors.password}
                            hint={passwordHint}
                        >
                            <PasswordInput
                                id="password"
                                autoComplete="new-password"
                                required
                                value={data.password}
                                onChange={(e) =>
                                    setData('password', e.target.value)
                                }
                                passwordrules={passwordRules}
                            />
                        </Field>
                        <Field
                            id="password_confirmation"
                            label="Repeat password"
                            error={errors.password_confirmation}
                        >
                            <PasswordInput
                                id="password_confirmation"
                                autoComplete="new-password"
                                required
                                value={data.password_confirmation}
                                onChange={(e) =>
                                    setData(
                                        'password_confirmation',
                                        e.target.value,
                                    )
                                }
                            />
                        </Field>
                    </>
                )}

                {step === 2 && (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field
                                id="first_name"
                                label="First name"
                                error={errors.first_name}
                            >
                                <Input
                                    id="first_name"
                                    autoComplete="given-name"
                                    autoFocus
                                    required
                                    value={data.first_name}
                                    onChange={(e) =>
                                        setData('first_name', e.target.value)
                                    }
                                />
                            </Field>
                            <Field
                                id="last_name"
                                label="Last name"
                                error={errors.last_name}
                            >
                                <Input
                                    id="last_name"
                                    autoComplete="family-name"
                                    required
                                    value={data.last_name}
                                    onChange={(e) =>
                                        setData('last_name', e.target.value)
                                    }
                                />
                            </Field>
                        </div>
                        <Field
                            id="phone"
                            label="Phone"
                            error={errors.phone}
                            hint="International format, for example +441234567890."
                        >
                            <Input
                                id="phone"
                                type="tel"
                                autoComplete="tel"
                                required
                                value={data.phone}
                                onChange={(e) =>
                                    setData('phone', e.target.value)
                                }
                                placeholder="+441234567890"
                            />
                        </Field>
                        <Field
                            id="birth_date"
                            label="Date of birth"
                            error={errors.birth_date}
                            hint={`You must be ${site.min_age} or older.`}
                        >
                            <Input
                                id="birth_date"
                                type="date"
                                autoComplete="bday"
                                required
                                max={maxBirthDate}
                                value={data.birth_date}
                                onChange={(e) =>
                                    setData('birth_date', e.target.value)
                                }
                            />
                        </Field>
                    </>
                )}

                {step === 3 && (
                    <>
                        <Field
                            id="address_line"
                            label="Street, house, apartment"
                            error={errors.address_line}
                        >
                            <Input
                                id="address_line"
                                autoComplete="street-address"
                                autoFocus
                                required
                                value={data.address_line}
                                onChange={(e) =>
                                    setData('address_line', e.target.value)
                                }
                            />
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field id="city" label="City" error={errors.city}>
                                <Input
                                    id="city"
                                    autoComplete="address-level2"
                                    required
                                    value={data.city}
                                    onChange={(e) =>
                                        setData('city', e.target.value)
                                    }
                                />
                            </Field>
                            <Field
                                id="postal_code"
                                label="Postal code"
                                error={errors.postal_code}
                            >
                                <Input
                                    id="postal_code"
                                    autoComplete="postal-code"
                                    required
                                    value={data.postal_code}
                                    onChange={(e) =>
                                        setData('postal_code', e.target.value)
                                    }
                                />
                            </Field>
                        </div>
                        <Field
                            id="country"
                            label="Country"
                            error={errors.country}
                        >
                            <CountrySelect
                                countries={countries}
                                value={data.country}
                                onChange={(v) => setData('country', v)}
                            />
                        </Field>
                        <div className="grid gap-1.5">
                            <label
                                className="flex items-start gap-3 text-sm"
                                htmlFor="terms"
                            >
                                <Checkbox
                                    id="terms"
                                    checked={data.terms}
                                    onCheckedChange={(v) =>
                                        setData('terms', v === true)
                                    }
                                    className="mt-0.5"
                                />
                                <span>
                                    I am at least {site.min_age} years old and I
                                    agree to the{' '}
                                    <a
                                        href="/legal/terms"
                                        target="_blank"
                                        className="underline"
                                    >
                                        Terms &amp; Conditions
                                    </a>{' '}
                                    and the{' '}
                                    <a
                                        href="/legal/privacy"
                                        target="_blank"
                                        className="underline"
                                    >
                                        Privacy Policy
                                    </a>
                                    .
                                </span>
                            </label>
                            <InputError message={errors.terms} />
                        </div>
                    </>
                )}

                <div className="mt-2 flex gap-2">
                    {step > 1 && (
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setStep(step - 1)}
                        >
                            Back
                        </Button>
                    )}
                    <Button
                        type="submit"
                        className="flex-1"
                        disabled={processing}
                        data-test="register-next"
                    >
                        {processing && <Spinner />}
                        {step < 3 ? 'Continue' : 'Create account'}
                    </Button>
                </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <TextLink href="/login">Log in</TextLink>
            </p>
            <p className="mt-2 text-center text-xs text-muted-foreground">
                All fields are required. Your details appear on your invoices.{' '}
                <Link href="/legal/privacy" className="underline">
                    How we use your data
                </Link>
            </p>
        </>
    );
}

Register.layout = {
    title: 'Create your account',
    description: 'Three short steps. You must be 18 or older.',
};
