<?php

namespace App\Http\Controllers\Auth;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

/**
 * Server-side check of one registration step before the next one opens.
 * The final POST /register validates everything again.
 */
class RegisterStepController extends Controller
{
    use PasswordValidationRules, ProfileValidationRules;

    public function __invoke(Request $request, int $step): RedirectResponse
    {
        $input = $this->normaliseProfile($request->all());

        $rules = match ($step) {
            1 => ['email' => $this->emailRules(), 'password' => $this->passwordRules()],
            2 => $this->personalRules(),
            3 => [...$this->addressRules(), 'terms' => ['accepted']],
            default => abort(404),
        };

        Validator::make($input, $rules, [
            ...$this->profileMessages(),
            'terms.accepted' => 'You must accept the Terms & Conditions and the Privacy Policy.',
        ])->validate();

        return back();
    }
}
