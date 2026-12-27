<?php
declare(strict_types=1);

$port = (int)(getenv('TEST_API_PORT') ?: 8099);

function apiCall(string $method, string $path, ?array $body = null, ?string $token = null): array
{
    global $port;
    $headers = ["Content-Type: application/json"];
    if ($token !== null) {
        $headers[] = "Authorization: Bearer $token";
    }
    $opts = [
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headers),
            'ignore_errors' => true,
        ],
    ];
    if ($body !== null) {
        $opts['http']['content'] = json_encode($body);
    }
    $ctx = stream_context_create($opts);
    $raw = @file_get_contents("http://127.0.0.1:$port$path", false, $ctx);
    $statusLine = $http_response_header[0] ?? 'HTTP/1.1 500';
    preg_match('/\s(\d{3})\s/', $statusLine, $m);
    $status = (int)($m[1] ?? 500);
    return ['status' => $status, 'data' => json_decode($raw ?: '{}', true)];
}

$ready = false;
for ($i = 0; $i < 30; $i++) {
    $res = apiCall('GET', '/api/health');
    if (($res['status'] ?? 0) === 200 && !empty($res['data']['ok'])) {
        $ready = true;
        break;
    }
    usleep(100000);
}

$failures = [];
$assert = static function (bool $cond, string $msg) use (&$failures): void {
    if (!$cond) {
        $failures[] = $msg;
    }
};

$assert($ready, 'Server health check failed');

// 1. Login demo user
$login = apiCall('POST', '/api/auth/login', ['email' => 'jey@demo', 'password' => 'demo123']);
$assert($login['status'] === 200 && !empty($login['data']['token']), 'Demo login failed');
$demoToken = $login['data']['token'] ?? '';

// 2. Register new user + security question + reset password
$reg = apiCall('POST', '/api/auth/register', [
    'name' => 'Budi',
    'email' => 'budi@test.local',
    'password' => 'rahasia1',
    'securityQuestion' => 'Kota lahir?',
    'securityAnswer' => 'Surabaya',
]);
$assert($reg['status'] === 201 && !empty($reg['data']['token']), 'Register failed');
$budiToken = $reg['data']['token'] ?? '';

$q = apiCall('GET', '/api/auth/security-question?email=budi@test.local');
$assert($q['status'] === 200 && ($q['data']['securityQuestion'] ?? '') === 'Kota lahir?', 'Security question mismatch');

$badReset = apiCall('POST', '/api/auth/reset-password', [
    'email' => 'budi@test.local',
    'securityAnswer' => 'Jakarta',
    'newPassword' => 'baru1234',
]);
$assert($badReset['status'] === 400, 'Wrong security answer should fail');

$okReset = apiCall('POST', '/api/auth/reset-password', [
    'email' => 'budi@test.local',
    'securityAnswer' => 'surabaya',
    'newPassword' => 'baru1234',
]);
$assert($okReset['status'] === 200, 'Password reset failed');

$newLogin = apiCall('POST', '/api/auth/login', ['email' => 'budi@test.local', 'password' => 'baru1234']);
$assert($newLogin['status'] === 200, 'Login with new password failed');

// Old token before password reset must be revoked
$oldMe = apiCall('GET', '/api/auth/me', null, $budiToken);
$assert($oldMe['status'] === 401, 'Old token should be revoked after password reset');
$budiToken = $newLogin['data']['token'] ?? '';

// 3. Categories & Products
$cats = apiCall('GET', '/api/categories');
$assert($cats['status'] === 200 && count($cats['data']['categories'] ?? []) === 5, 'Categories count != 5');

$prods = apiCall('GET', '/api/products?sort=price_asc');
$assert($prods['status'] === 200 && count($prods['data']['products'] ?? []) === 16, 'Products count != 16');

// 4. Cart & Order + Ownership check
$addr = apiCall('POST', '/api/addresses', [
    'label' => 'Rumah',
    'recipient' => 'Budi',
    'phone' => '0812345',
    'street' => 'Jl. Mawar 1',
    'city' => 'Surabaya',
    'postal' => '60111',
    'is_default' => 1,
], $budiToken);
$assert($addr['status'] === 201, 'Create address failed');
$addrId = (int)($addr['data']['address']['id'] ?? 0);

$addCart = apiCall('POST', '/api/cart/items', ['productId' => 1, 'qty' => 2], $budiToken);
$assert($addCart['status'] === 200, 'Add to cart failed');

// Demo user trying to use Budi's address must fail
apiCall('POST', '/api/cart/items', ['productId' => 1, 'qty' => 1], $demoToken);
$idorOrder = apiCall('POST', '/api/orders', ['addressId' => $addrId, 'paymentMethod' => 'cod'], $demoToken);
$assert($idorOrder['status'] === 400, 'IDOR address check failed');

// Budi creates order (with address snapshot)
$order = apiCall('POST', '/api/orders', ['addressId' => $addrId, 'paymentMethod' => 'cod'], $budiToken);
$assert($order['status'] === 201 && !empty($order['data']['order']['order_number']), 'Create order failed');
$assert(($order['data']['order']['address_snapshot']['city'] ?? '') === 'Surabaya', 'Address snapshot missing');
$orderId = (int)($order['data']['order']['id'] ?? 0);

// Complete order updates status to selesai on server
$completed = apiCall('POST', "/api/orders/$orderId/complete", null, $budiToken);
$assert($completed['status'] === 200 && ($completed['data']['order']['status'] ?? '') === 'selesai', 'Complete order failed');

// Demo user cannot read Budi's order items
$stolenItems = apiCall('GET', "/api/orders/$orderId/items", null, $demoToken);
$assert(count($stolenItems['data']['items'] ?? []) === 0, 'IDOR order items check failed');

$ownedItems = apiCall('GET', "/api/orders/$orderId/items", null, $budiToken);
$assert(count($ownedItems['data']['items'] ?? []) === 1, 'Owned order items check failed');

// Deleting address used in order now succeeds and preserves address_snapshot
$delAddr = apiCall('DELETE', "/api/addresses/$addrId", null, $budiToken);
$assert($delAddr['status'] === 200, 'Deleting address should succeed with address_snapshot');
$orderAfterDel = apiCall('GET', "/api/orders/$orderId", null, $budiToken);
$orderRow = $orderAfterDel['data']['order'] ?? [];
$assert(array_key_exists('address_id', $orderRow) && $orderRow['address_id'] === null, 'Order address_id should be null after delete');
$assert(($orderRow['address_snapshot']['city'] ?? '') === 'Surabaya', 'Address snapshot should persist after delete');

// 5. Rate limiting on failed login attempts (10 allowed, 11th -> 429)
$got429 = false;
for ($i = 0; $i < 12; $i++) {
    $bad = apiCall('POST', '/api/auth/login', ['email' => 'jey@demo', 'password' => 'salah']);
    if ($bad['status'] === 429) {
        $got429 = true;
        break;
    }
}
$assert($got429, 'Rate limit 429 not triggered on repeated failed logins');

if ($failures) {
    foreach ($failures as $f) {
        fwrite(STDERR, "FAIL: $f\n");
    }
    exit(1);
}

echo "ALL PHP API E2E TESTS PASSED\n";
