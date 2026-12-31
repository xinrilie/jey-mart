<?php
declare(strict_types=1);

const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function createAuthToken(PDO $pdo, int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $stmt = $pdo->prepare('INSERT INTO auth_tokens (token, user_id, created_at) VALUES (?, ?, ?)');
    $stmt->execute([$token, $userId, time()]);
    return $token;
}

function revokeUserTokens(PDO $pdo, int $userId): void
{
    $pdo->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([$userId]);
}

function enforceRateLimit(PDO $pdo, string $action, int $maxAttempts = 10, int $windowSeconds = 300): void
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $key = $action . ':' . $ip;
    $now = time();

    $stmt = $pdo->prepare('SELECT attempts, reset_at FROM rate_limits WHERE rate_key = ?');
    $stmt->execute([$key]);
    $row = $stmt->fetch();

    if (!$row || (int)$row['reset_at'] <= $now) {
        $pdo->prepare(
            'INSERT INTO rate_limits (rate_key, attempts, reset_at) VALUES (?, 1, ?)
             ON CONFLICT(rate_key) DO UPDATE SET attempts = 1, reset_at = excluded.reset_at'
        )->execute([$key, $now + $windowSeconds]);
        return;
    }

    $attempts = (int)$row['attempts'] + 1;
    if ($attempts > $maxAttempts) {
        errorResponse('Terlalu banyak percobaan. Silakan coba beberapa menit lagi.', 429);
    }

    $pdo->prepare('UPDATE rate_limits SET attempts = ? WHERE rate_key = ?')->execute([$attempts, $key]);
}

function clearRateLimit(PDO $pdo, string $action): void
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $pdo->prepare('DELETE FROM rate_limits WHERE rate_key = ?')->execute([$action . ':' . $ip]);
}

function getBearerToken(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (preg_match('/Bearer\s+([a-f0-9]{64})/i', $header, $matches)) {
        return $matches[1];
    }
    return null;
}

function requireAuthUser(PDO $pdo): array
{
    $token = getBearerToken();
    if ($token === null) {
        errorResponse('Sesi tidak valid atau belum login', 401);
    }

    $stmt = $pdo->prepare(
        'SELECT u.id, u.name, u.email, u.created_at, t.created_at AS token_created_at
         FROM auth_tokens t
         INNER JOIN users u ON u.id = t.user_id
         WHERE t.token = ?'
    );
    $stmt->execute([$token]);
    $row = $stmt->fetch();

    if (!$row || isDemoAccountDisabled($row['email'])) {
        errorResponse('Sesi berakhir, silakan login ulang', 401);
    }

    if ((time() - (int)$row['token_created_at']) > TOKEN_TTL_SECONDS) {
        $pdo->prepare('DELETE FROM auth_tokens WHERE token = ?')->execute([$token]);
        errorResponse('Sesi kedaluwarsa, silakan login ulang', 401);
    }

    unset($row['token_created_at']);
    $row['id'] = (int)$row['id'];
    return $row;
}
