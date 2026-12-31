<?php

namespace App\Modules\User\Presentation\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\User\Application\UseCases\AuthenticateWithGoogleUseCase;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;

class GoogleAuthController extends Controller
{
    public function redirect(): \Symfony\Component\HttpFoundation\RedirectResponse
    {
        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request, AuthenticateWithGoogleUseCase $useCase): RedirectResponse
    {
        try {
            $googleUser = Socialite::driver('google')->user();

            $rawUser = $googleUser instanceof SocialiteUser ? $googleUser->user : [];
            $emailVerified = ($rawUser['email_verified'] ?? $rawUser['verified_email'] ?? false) === true
                || ($rawUser['email_verified'] ?? $rawUser['verified_email'] ?? null) === 'true';

            $email = $googleUser->getEmail();
            $googleId = $googleUser->getId();

            if ($email === '' || $googleId === '') {
                return redirect()->route('login')->withErrors([
                    'email' => 'Google authentication failed. Please try again.',
                ]);
            }

            $name = $googleUser->getName();
            $user = $useCase->execute(
                googleId: $googleId,
                email: $email,
                name: $name !== '' ? $name : explode('@', $email)[0],
                emailVerified: $emailVerified,
            );

            Auth::login($user, remember: true);
            $request->session()->regenerate();

            return redirect()->intended(route('dashboard'));
        } catch (ValidationException $e) {
            return redirect()->route('login')->withErrors($e->errors());
        } catch (\Throwable) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google authentication failed. Please try again.',
            ]);
        }
    }
}
