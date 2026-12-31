<?php

namespace App\Modules\User\Infrastructure\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

final class GoogleIdTokenVerifier
{
    /**
     * Verify a Google ID token via Google's tokeninfo endpoint.
     *
     * @return array{google_id: string, email: string, name: string, email_verified: bool}
     */
    public function verify(string $idToken): array
    {
        $allowedClientIds = config('services.google.allowed_client_ids', []);
        if (! is_array($allowedClientIds) || $allowedClientIds === []) {
            throw ValidationException::withMessages([
                'id_token' => 'Google authentication is not configured.',
            ]);
        }

        $response = Http::timeout(5)->get('https://oauth2.googleapis.com/tokeninfo', [
            'id_token' => $idToken,
        ]);

        if (! $response->successful()) {
            throw ValidationException::withMessages([
                'id_token' => 'Invalid Google ID token.',
            ]);
        }

        $payload = $response->json();
        if (! is_array($payload)) {
            throw ValidationException::withMessages([
                'id_token' => 'Invalid Google ID token.',
            ]);
        }

        $sub = $payload['sub'] ?? null;
        $email = $payload['email'] ?? null;
        $aud = $payload['aud'] ?? null;
        $iss = $payload['iss'] ?? null;
        $exp = $payload['exp'] ?? null;

        if (
            ! is_string($sub) || $sub === ''
            || ! is_string($email) || $email === ''
            || ! is_string($aud) || ! in_array($aud, $allowedClientIds, true)
            || ! is_string($iss) || ! in_array($iss, ['https://accounts.google.com', 'accounts.google.com'], true)
            || ! is_numeric($exp) || (int) $exp <= time()
        ) {
            throw ValidationException::withMessages([
                'id_token' => 'Invalid Google ID token.',
            ]);
        }

        $emailVerified = ($payload['email_verified'] ?? false) === true
            || ($payload['email_verified'] ?? null) === 'true';

        $name = is_string($payload['name'] ?? null) && $payload['name'] !== ''
            ? $payload['name']
            : explode('@', $email)[0];

        return [
            'google_id' => $sub,
            'email' => $email,
            'name' => $name,
            'email_verified' => $emailVerified,
        ];
    }
}
