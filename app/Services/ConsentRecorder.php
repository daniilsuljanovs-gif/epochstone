<?php

namespace App\Services;

use App\Models\Consent;
use App\Models\User;
use App\Support\Site;
use Illuminate\Http\Request;

/**
 * Stores what the user agreed to: time, document versions, IP and the exact statements.
 */
class ConsentRecorder
{
    /**
     * @param  list<string>  $statements
     */
    public function record(User $user, string $type, array $statements, Request $request, ?int $orderId = null): Consent
    {
        return Consent::create([
            'user_id' => $user->id,
            'order_id' => $orderId,
            'type' => $type,
            'documents' => Site::documentVersions(),
            'statements' => $statements,
            'ip' => (string) $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 1000),
            'accepted_at' => now(),
        ]);
    }

    public static function registrationStatement(): string
    {
        return 'I am at least '.Site::get('legal.min_age').' years old and I agree to the Terms & Conditions and the Privacy Policy.';
    }

    /**
     * @return list<string>
     */
    public static function purchaseStatements(): array
    {
        return [
            'I agree to the Terms & Conditions and the Refund & Cancellation Policy.',
            'I request immediate delivery of the digital content and acknowledge that I lose my right of withdrawal once the '.Site::get('coin.name').' are credited to my account.',
        ];
    }
}
