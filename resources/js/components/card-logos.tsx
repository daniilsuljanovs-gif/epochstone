import { cn } from '@/lib/utils';

/**
 * Visa and Mastercard acceptance marks (checklist item 10).
 */
export function VisaLogo({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 64 40"
            role="img"
            aria-label="Visa"
            className={cn('h-8 w-auto', className)}
        >
            <rect width="64" height="40" rx="6" fill="#ffffff" />
            <text
                x="32"
                y="27"
                textAnchor="middle"
                fontFamily="Arial, Helvetica, sans-serif"
                fontSize="19"
                fontStyle="italic"
                fontWeight="900"
                fill="#1A1F71"
                letterSpacing="0.5"
            >
                VISA
            </text>
        </svg>
    );
}

export function MastercardLogo({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 64 40"
            role="img"
            aria-label="Mastercard"
            className={cn('h-8 w-auto', className)}
        >
            <rect width="64" height="40" rx="6" fill="#ffffff" />
            <circle cx="26" cy="20" r="12" fill="#EB001B" />
            <circle cx="38" cy="20" r="12" fill="#F79E1B" />
            <path
                d="M32 9.6a12 12 0 0 1 0 20.8a12 12 0 0 1 0-20.8z"
                fill="#FF5F00"
            />
        </svg>
    );
}

export function CardLogos({ className }: { className?: string }) {
    return (
        <div className={cn('flex items-center gap-2', className)}>
            <VisaLogo />
            <MastercardLogo />
        </div>
    );
}
