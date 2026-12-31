<?php

namespace App\Modules\User\Presentation\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\User\Application\UseCases\AuthenticateWithGoogleUseCase;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel;
use App\Modules\User\Infrastructure\Services\GoogleIdTokenVerifier;
use App\Modules\User\Presentation\Http\Requests\GoogleLoginApiRequest;
use App\Modules\User\Presentation\Http\Requests\LoginApiRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

class AuthApiController extends Controller
{
    /**
     * Authenticate user and generate Sanctum token.
     */
    public function login(LoginApiRequest $request): JsonResponse
    {
        $user = UserModel::where('email', $request->email)->first();

        if (! $user || ! is_string($user->password) || ! Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => 'The provided credentials do not match our records.',
                'errors' => [
                    'email' => [
                        'The provided credentials do not match our records.',
                    ],
                ],
            ], 422);
        }

        $token = $user->createToken($request->device_name ?? 'mobile-app')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'data' => [
                'token' => $token,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                ],
            ],
        ], 200);
    }

    /**
     * Authenticate user via Google ID token (mobile/API) and generate Sanctum token.
     */
    public function googleLogin(
        GoogleLoginApiRequest $request,
        GoogleIdTokenVerifier $verifier,
        AuthenticateWithGoogleUseCase $useCase,
    ): JsonResponse {
        $verified = $verifier->verify($request->string('id_token')->toString());

        $user = $useCase->execute(
            googleId: $verified['google_id'],
            email: $verified['email'],
            name: $verified['name'],
            emailVerified: $verified['email_verified'],
        );

        $deviceName = $request->input('device_name');
        $token = $user->createToken(is_string($deviceName) && $deviceName !== '' ? $deviceName : 'mobile-app')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'data' => [
                'token' => $token,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                ],
            ],
        ], 200);
    }

    /**
     * Revoke the user's current access token.
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Successfully logged out',
        ], 200);
    }

    /**
     * Get the authenticated user's profile.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'status' => 'success',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
        ], 200);
    }
}
