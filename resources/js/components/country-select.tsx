import type { Country } from '@/types';

export default function CountrySelect({
    countries,
    value,
    onChange,
    id = 'country',
}: {
    countries: Country[];
    value: string;
    onChange: (value: string) => void;
    id?: string;
}) {
    return (
        <select
            id={id}
            name="country"
            required
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete="country"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none [&>option]:bg-popover"
        >
            <option value="">Select your country</option>
            {countries.map((c) => (
                <option key={c.code} value={c.code}>
                    {c.name}
                </option>
            ))}
        </select>
    );
}
