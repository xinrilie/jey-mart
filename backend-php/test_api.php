<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/config/database.php';

$listener = stream_socket_server('tcp://127.0.0.1:0');
if ($listener === false) {
    throw new RuntimeException('Unable to reserve a local test port');
}
$testAddress = stream_socket_get_name($listener, false);
fclose($listener);
if ($testAddress === false) {
    throw new RuntimeException('Unable to determine the local test port');
}

$testDb = tempnam(sys_get_temp_dir(), 'jeymart-api-');
if ($testDb === false) {
    throw new RuntimeException('Unable to create the temporary SQLite database');
}
$server = null;
$serverLog = null;
register_shutdown_function(static function () use (&$server, &$serverLog, $testDb): void {
    if (is_resource($server)) {
        proc_terminate($server);
        proc_close($server);
    }
    if (is_resource($serverLog)) {
        fclose($serverLog);
    }
    foreach ([$testDb, $testDb . '-journal', $testDb . '-wal', $testDb . '-shm'] as $path) {
        if (is_file($path)) {
            unlink($path);
        }
    }
});

putenv('APP_ENV=test');
putenv('JEYMART_DB_PATH=' . $testDb);
$serverLog = tmpfile();
if ($serverLog === false) {
    throw new RuntimeException('Unable to create the test server log');
}
$server = proc_open(
    [PHP_BINARY, '-S', $testAddress, 'index.php'],
    [0 => ['pipe', 'r'], 1 => $serverLog, 2 => $serverLog],
    $pipes,
    __DIR__
);
if (!is_resource($server)) {
    throw new RuntimeException('Unable to start the API test server');
}
fclose($pipes[0]);

function apiCall(string $method, string $path, ?array $body = null, ?string $token = null, ?string $idempotencyKey = null): array
{
    global $testAddress;
    $headers = ["Content-Type: application/json"];
    if ($token !== null) {
        $headers[] = "Authorization: Bearer $token";
    }
    if ($idempotencyKey !== null) {
        $headers[] = "Idempotency-Key: $idempotencyKey";
    }
    $opts = [
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headers),
            'ignore_errors' => true,
            'timeout' => 3,
        ],
    ];
    if ($body !== null) {
        $opts['http']['content'] = json_encode($body);
    }
    $ctx = stream_context_create($opts);
    $raw = @file_get_contents("http://$testAddress$path", false, $ctx);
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
if (!$ready) {
    rewind($serverLog);
    fwrite(STDERR, stream_get_contents($serverLog));
    exit(1);
}

$legacy = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
initSchemaAndSeed($legacy);
$legacy->exec('DROP INDEX idx_orders_user_idempotency');
$legacy->exec('ALTER TABLE products DROP COLUMN image_url');
$legacy->exec('ALTER TABLE orders DROP COLUMN idempotency_address_id');
$legacy->exec('ALTER TABLE orders DROP COLUMN idempotency_key');
$legacy->exec("UPDATE products SET stock = 3, sold_count = 700, price = 12345, name = 'Produk tersimpan' WHERE id = 1");
$legacy->exec('PRAGMA user_version = 2');
initSchemaAndSeed($legacy);
$legacyProduct = $legacy->query('SELECT stock, sold_count, price, name, image_url FROM products WHERE id = 1')->fetch();
$assert((int)$legacy->query('PRAGMA user_version')->fetchColumn() === DB_SCHEMA_VERSION, 'Legacy database did not reach the current schema version');
$assert(
    $legacyProduct['stock'] === 3 && $legacyProduct['sold_count'] === 700
    && (float)$legacyProduct['price'] === 12345.0 && $legacyProduct['name'] === 'Produk tersimpan',
    'Migration overwrote existing catalog or inventory data'
);

putenv('APP_ENV=production');
$production = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
initSchemaAndSeed($production);
$assert((int)$production->query('SELECT COUNT(*) FROM users')->fetchColumn() === 0, 'Production seed created a demo user');
$assert(isDemoAccountDisabled(DEMO_EMAIL), 'Production must block demo accounts carried over from development');
putenv('APP_ENV=test');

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
$pageOne = apiCall('GET', '/api/products?sort=rating&limit=10');
$pageTwo = apiCall('GET', '/api/products?sort=rating&limit=10&offset=10');
$pageIds = array_column(array_merge($pageOne['data']['products'] ?? [], $pageTwo['data']['products'] ?? []), 'id');
$assert(($pageOne['data']['total'] ?? 0) === 16 && count(array_unique($pageIds)) === 16, 'Product pagination missed or duplicated products');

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
$orderPayload = ['addressId' => $addrId, 'paymentMethod' => 'cod'];
$checkoutKey = 'checkout-attempt-1';
$order = apiCall('POST', '/api/orders', $orderPayload, $budiToken, $checkoutKey);
$assert($order['status'] === 201 && !empty($order['data']['order']['order_number']), 'Create order failed');
$assert(($order['data']['order']['address_snapshot']['city'] ?? '') === 'Surabaya', 'Address snapshot missing');
$orderId = (int)($order['data']['order']['id'] ?? 0);
$retry = apiCall('POST', '/api/orders', $orderPayload, $budiToken, $checkoutKey);
$assert($retry['status'] === 200 && ($retry['data']['order']['id'] ?? null) === $orderId, 'Identical checkout retry failed');
$changedPayment = apiCall('POST', '/api/orders', ['addressId' => $addrId, 'paymentMethod' => 'manual_transfer'], $budiToken, $checkoutKey);
$assert($changedPayment['status'] === 409, 'Checkout key accepted a different payment method');
$changedAddress = apiCall('POST', '/api/orders', ['addressId' => $addrId + 1, 'paymentMethod' => 'cod'], $budiToken, $checkoutKey);
$assert($changedAddress['status'] === 409, 'Checkout key accepted a different address');
$productAfterOrder = apiCall('GET', '/api/products/1');
$assert(($productAfterOrder['data']['product']['stock'] ?? null) === 23, 'Checkout retry changed inventory more than once');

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
$retryAfterDelete = apiCall('POST', '/api/orders', $orderPayload, $budiToken, $checkoutKey);
$assert($retryAfterDelete['status'] === 200 && ($retryAfterDelete['data']['order']['id'] ?? null) === $orderId, 'Checkout retry lost its original address after deletion');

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
