<?php

use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;
use Illuminate\Support\Facades\Http;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteTwoUser;
use Symfony\Component\HttpFoundation\RedirectResponse as SymfonyRedirectResponse;

beforeEach(function () {
    config()->set('services.google.client_id', 'test-google-client-id');
    config()->set('services.google.client_secret', 'test-google-secret');
    config()->set('services.google.redirect', 'http://localhost/auth/google/callback');
    config()->set('services.google.allowed_client_ids', ['test-google-client-id']);
});

it('redirects guests to Google OAuth consent screen', function () {
    $provider = Mockery::mock();
    $provider->shouldReceive('redirect')
        ->once()
        ->andReturn(new SymfonyRedirectResponse('https://accounts.google.com/o/oauth2/auth'));

    Socialite::shouldReceive('driver')
        ->once()
        ->with('google')
        ->andReturn($provider);

    $this->get('/auth/google/redirect')
        ->assertRedirect('https://accounts.google.com/o/oauth2/auth');
});

it('creates and authenticates a new user on valid Google web callback', function () {
    $googleUser = (new SocialiteTwoUser)->setRaw([
        'sub' => 'google-uid-123',
        'email' => 'newgoogle@example.com',
        'name' => 'Google User',
        'email_verified' => true,
    ])->map([
        'id' => 'google-uid-123',
        'email' => 'newgoogle@example.com',
        'name' => 'Google User',
    ]);

    $provider = Mockery::mock();
    $provider->shouldReceive('user')->once()->andReturn($googleUser);

    Socialite::shouldReceive('driver')->once()->with('google')->andReturn($provider);

    $this->get('/auth/google/callback')
        ->assertRedirect(route('dashboard'));

    $this->assertAuthenticated();
    $user = User::where('email', 'newgoogle@example.com')->firstOrFail();
    expect($user->google_id)->toBe('google-uid-123');
    expect($user->password)->toBeNull();
    expect($user->email_verified_at)->not->toBeNull();
});

it('links an existing email user on Google web callback without duplicating', function () {
    $existing = User::factory()->create([
        'email' => 'existing@example.com',
        'google_id' => null,
    ]);

    $googleUser = (new SocialiteTwoUser)->setRaw([
        'sub' => 'google-uid-existing',
        'email' => 'existing@example.com',
        'name' => 'Existing User',
        'email_verified' => true,
    ])->map([
        'id' => 'google-uid-existing',
        'email' => 'existing@example.com',
        'name' => 'Existing User',
    ]);

    $provider = Mockery::mock();
    $provider->shouldReceive('user')->once()->andReturn($googleUser);

    Socialite::shouldReceive('driver')->once()->with('google')->andReturn($provider);

    $this->get('/auth/google/callback')
        ->assertRedirect(route('dashboard'));

    expect(User::where('email', 'existing@example.com')->count())->toBe(1);
    expect($existing->fresh()->google_id)->toBe('google-uid-existing');
});

it('rejects unverified Google email on web callback', function () {
    $googleUser = (new SocialiteTwoUser)->setRaw([
        'sub' => 'google-uid-unverified',
        'email' => 'unverified@example.com',
        'name' => 'Unverified',
        'email_verified' => false,
    ])->map([
        'id' => 'google-uid-unverified',
        'email' => 'unverified@example.com',
        'name' => 'Unverified',
    ]);

    $provider = Mockery::mock();
    $provider->shouldReceive('user')->once()->andReturn($googleUser);

    Socialite::shouldReceive('driver')->once()->with('google')->andReturn($provider);

    $this->get('/auth/google/callback')
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('email');

    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => 'unverified@example.com']);
});

it('authenticates mobile API via valid Google ID token and issues working Sanctum token', function () {
    Http::fake([
        'oauth2.googleapis.com/tokeninfo*' => Http::response([
            'sub' => 'google-mobile-123',
            'email' => 'mobile@example.com',
            'name' => 'Mobile User',
            'aud' => 'test-google-client-id',
            'iss' => 'https://accounts.google.com',
            'exp' => (string) (time() + 3600),
            'email_verified' => 'true',
        ], 200),
    ]);

    $response = $this->postJson('/api/auth/google', [
        'id_token' => 'valid-google-id-token',
        'device_name' => 'pixel-9',
    ])->assertOk()
        ->assertJsonPath('status', 'success')
        ->assertJsonPath('data.user.email', 'mobile@example.com');

    $token = $response->json('data.token');
    expect($token)->toBeString()->not->toBeEmpty();

    $this->withHeader('Authorization', "Bearer {$token}")
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('data.email', 'mobile@example.com');
});

it('rejects invalid audience, expired token, unverified email, or rejected Google tokeninfo', function (array $payload, int $status) {
    Http::fake([
        'oauth2.googleapis.com/tokeninfo*' => Http::response($payload, $status),
    ]);

    $this->postJson('/api/auth/google', [
        'id_token' => 'bad-token',
    ])->assertStatus(422);
})->with([
    'invalid aud' => [[
        'sub' => 'g1',
        'email' => 'a@example.com',
        'aud' => 'wrong-client-id',
        'iss' => 'https://accounts.google.com',
        'exp' => time() + 3600,
        'email_verified' => 'true',
    ], 200],
    'expired exp' => [[
        'sub' => 'g2',
        'email' => 'b@example.com',
        'aud' => 'test-google-client-id',
        'iss' => 'https://accounts.google.com',
        'exp' => time() - 60,
        'email_verified' => 'true',
    ], 200],
    'unverified email' => [[
        'sub' => 'g3',
        'email' => 'c@example.com',
        'aud' => 'test-google-client-id',
        'iss' => 'https://accounts.google.com',
        'exp' => time() + 3600,
        'email_verified' => 'false',
    ], 200],
    'google 400 error' => [[
        'error_description' => 'Invalid Value',
    ], 400],
]);

it('returns 422 instead of 500 when password login is attempted on a Google-only account', function () {
    $user = User::factory()->create([
        'email' => 'googleonly@example.com',
        'google_id' => 'google-only-1',
        'password' => null,
    ]);

    $this->postJson('/api/auth/login', [
        'email' => $user->email,
        'password' => 'any-password',
    ])->assertStatus(422);
});
