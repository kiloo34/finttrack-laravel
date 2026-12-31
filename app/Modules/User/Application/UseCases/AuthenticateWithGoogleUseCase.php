<?php

namespace App\Modules\User\Application\UseCases;

use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

final class AuthenticateWithGoogleUseCase
{
    public function execute(string $googleId, string $email, string $name, bool $emailVerified): UserModel
    {
        if (! $emailVerified) {
            throw ValidationException::withMessages([
                'email' => 'Google account email must be verified.',
            ]);
        }

        $existingByGoogleId = UserModel::query()->where('google_id', $googleId)->first();
        if ($existingByGoogleId) {
            return $existingByGoogleId;
        }

        $existingByEmail = UserModel::query()->where('email', $email)->first();
        if ($existingByEmail) {
            $existingByEmail->google_id = $googleId;
            if ($existingByEmail->email_verified_at === null) {
                $existingByEmail->email_verified_at = Carbon::now();
            }
            $existingByEmail->save();

            return $existingByEmail;
        }

        return UserModel::query()->create([
            'name' => $name,
            'email' => $email,
            'google_id' => $googleId,
            'password' => null,
            'email_verified_at' => Carbon::now(),
        ]);
    }
}
