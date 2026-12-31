<?php
declare(strict_types=1);

date_default_timezone_set('Asia/Jakarta');

require_once __DIR__ . '/lib/response.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/lib/auth.php';

sendCorsHeaders();

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

const SHIPPING_FLAT = 10000;

function castProduct(array $p): array
{
    $p['id'] = (int)$p['id'];
    $p['category_id'] = (int)$p['category_id'];
    $p['price'] = (float)$p['price'];
    $p['compare_at_price'] = $p['compare_at_price'] !== null ? (float)$p['compare_at_price'] : null;
    $p['stock'] = (int)$p['stock'];
    $p['sold_count'] = (int)$p['sold_count'];
    $p['rating'] = (float)$p['rating'];
    $p['image_url'] = $p['image_url'] ?? null;
    return $p;
}

function castAddress(array $a): array
{
    $a['id'] = (int)$a['id'];
    $a['user_id'] = (int)$a['user_id'];
    $a['is_default'] = (int)$a['is_default'];
    return $a;
}

function castOrder(array $o): array
{
    $o['id'] = (int)$o['id'];
    $o['user_id'] = (int)$o['user_id'];
    $o['address_id'] = $o['address_id'] !== null ? (int)$o['address_id'] : null;
    if (isset($o['address_snapshot']) && is_string($o['address_snapshot'])) {
        $decoded = json_decode($o['address_snapshot'], true);
        $o['address_snapshot'] = is_array($decoded) && $decoded !== [] ? $decoded : null;
    }
    $o['subtotal'] = (float)$o['subtotal'];
    $o['shipping'] = (float)$o['shipping'];
    $o['total'] = (float)$o['total'];
    $o['created_at_ms'] = (int)$o['created_at_ms'];
    return $o;
}

try {
    $pdo = getDbConnection();
    $method = $_SERVER['REQUEST_METHOD'];
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
    $path = rtrim($path, '/') ?: '/';

    // Health check
    if ($method === 'GET' && ($path === '/api/health' || $path === '/')) {
        jsonResponse(['ok' => true, 'service' => 'JeyMart PHP API', 'php' => PHP_VERSION]);
    }

    // ===== Auth =====
    if ($method === 'POST' && $path === '/api/auth/register') {
        $body = getJsonBody();
        $name = trim((string)($body['name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');
        $question = trim((string)($body['securityQuestion'] ?? 'Nama hewan peliharaan pertama?'));
        $answer = strtolower(trim((string)($body['securityAnswer'] ?? '')));

        if ($name === '' || $email === '' || $password === '') {
            errorResponse('Nama, email, dan kata sandi wajib diisi', 400);
        }
        if (isDemoAccountDisabled($email)) {
            errorResponse('Email tersebut tidak dapat digunakan', 400);
        }
        if (strlen($password) < 6) {
            errorResponse('Kata sandi minimal 6 karakter', 400);
        }
        if ($question === '' || $answer === '') {
            errorResponse('Pertanyaan dan jawaban keamanan wajib diisi', 400);
        }

        $check = $pdo->prepare('SELECT id FROM users WHERE email = LOWER(?)');
        $check->execute([$email]);
        if ($check->fetch()) {
            errorResponse('Email sudah terdaftar', 409);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $ansHash = password_hash($answer, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare(
            'INSERT INTO users (name, email, password_hash, security_question, security_answer_hash, created_at)
             VALUES (?, LOWER(?), ?, ?, ?, CURRENT_TIMESTAMP)'
        );
        $stmt->execute([$name, $email, $hash, $question, $ansHash]);
        $userId = (int)$pdo->lastInsertId();

        $userStmt = $pdo->prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
        $userStmt->execute([$userId]);
        $user = $userStmt->fetch();
        $user['id'] = (int)$user['id'];

        $token = createAuthToken($pdo, $userId);
        jsonResponse(['user' => $user, 'token' => $token], 201);
    }

    if ($method === 'POST' && $path === '/api/auth/login') {
        enforceRateLimit($pdo, 'login', 10, 300);
        $body = getJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        $stmt = $pdo->prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = LOWER(?)');
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || isDemoAccountDisabled($email) || !password_verify($password, $row['password_hash'])) {
            errorResponse('Email atau kata sandi salah', 401);
        }

        clearRateLimit($pdo, 'login');
        $userId = (int)$row['id'];
        $token = createAuthToken($pdo, $userId);
        jsonResponse([
            'user' => [
                'id' => $userId,
                'name' => $row['name'],
                'email' => $row['email'],
                'created_at' => $row['created_at'],
            ],
            'token' => $token,
        ]);
    }

    if ($method === 'POST' && $path === '/api/auth/logout') {
        $token = getBearerToken();
        if ($token !== null) {
            $pdo->prepare('DELETE FROM auth_tokens WHERE token = ?')->execute([$token]);
        }
        jsonResponse(['ok' => true]);
    }

    if ($method === 'GET' && $path === '/api/auth/me') {
        $user = requireAuthUser($pdo);
        jsonResponse(['user' => $user]);
    }

    if ($method === 'PATCH' && $path === '/api/auth/profile') {
        $user = requireAuthUser($pdo);
        $body = getJsonBody();
        $name = trim((string)($body['name'] ?? ''));
        if ($name === '') {
            errorResponse('Nama tidak boleh kosong', 400);
        }
        $pdo->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$name, $user['id']]);
        $stmt = $pdo->prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
        $stmt->execute([$user['id']]);
        $updated = $stmt->fetch();
        $updated['id'] = (int)$updated['id'];
        jsonResponse(['user' => $updated]);
    }

    if ($method === 'GET' && $path === '/api/auth/security-question') {
        enforceRateLimit($pdo, 'security_question', 10, 300);
        $email = strtolower(trim((string)($_GET['email'] ?? '')));
        if ($email === '') {
            errorResponse('Email wajib diisi', 400);
        }
        $stmt = $pdo->prepare('SELECT security_question FROM users WHERE email = LOWER(?)');
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        // Return a generic fallback question when email is unknown to prevent account enumeration
        $question = $row && !isDemoAccountDisabled($email) ? $row['security_question'] : 'Nama hewan peliharaan pertama?';
        jsonResponse(['securityQuestion' => $question]);
    }

    if ($method === 'POST' && $path === '/api/auth/reset-password') {
        enforceRateLimit($pdo, 'reset_password', 10, 300);
        $body = getJsonBody();
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $answer = strtolower(trim((string)($body['securityAnswer'] ?? '')));
        $newPassword = (string)($body['newPassword'] ?? '');

        if ($email === '' || $answer === '' || $newPassword === '') {
            errorResponse('Email, jawaban keamanan, dan kata sandi baru wajib diisi', 400);
        }
        if (strlen($newPassword) < 6) {
            errorResponse('Kata sandi baru minimal 6 karakter', 400);
        }

        $stmt = $pdo->prepare('SELECT id, security_answer_hash FROM users WHERE email = LOWER(?)');
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || isDemoAccountDisabled($email) || !password_verify($answer, $row['security_answer_hash'])) {
            errorResponse('Jawaban keamanan salah atau email tidak ditemukan', 400);
        }

        $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
        $userId = (int)$row['id'];
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$newHash, $userId]);
        revokeUserTokens($pdo, $userId);
        clearRateLimit($pdo, 'reset_password');
        jsonResponse(['ok' => true]);
    }

    // ===== Categories & Products =====
    if ($method === 'GET' && $path === '/api/categories') {
        $rows = $pdo->query('SELECT id, name, slug FROM categories ORDER BY name')->fetchAll();
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id'];
        }
        jsonResponse(['categories' => $rows]);
    }

    if ($method === 'GET' && $path === '/api/products/featured') {
        $limit = max(1, min(50, (int)($_GET['limit'] ?? 4)));
        $stmt = $pdo->prepare(
            'SELECT id, category_id, name, slug, price, compare_at_price, stock, sold_count, rating, description, image_key, image_url
             FROM products
             ORDER BY rating DESC, sold_count DESC
             LIMIT ?'
        );
        $stmt->bindValue(1, $limit, PDO::PARAM_INT);
        $stmt->execute();
        $rows = array_map('castProduct', $stmt->fetchAll());
        jsonResponse(['products' => $rows]);
    }

    if ($method === 'GET' && $path === '/api/products') {
        $whereSql = '';
        $clauses = [];
        $params = [];

        if (!empty($_GET['search'])) {
            $clauses[] = 'name LIKE ?';
            $params[] = '%' . trim((string)$_GET['search']) . '%';
        }
        if (!empty($_GET['categoryId'])) {
            $clauses[] = 'category_id = ?';
            $params[] = (int)$_GET['categoryId'];
        }
        if (isset($_GET['minPrice']) && $_GET['minPrice'] !== '') {
            $clauses[] = 'price >= ?';
            $params[] = (float)$_GET['minPrice'];
        }
        if (isset($_GET['maxPrice']) && $_GET['maxPrice'] !== '') {
            $clauses[] = 'price <= ?';
            $params[] = (float)$_GET['maxPrice'];
        }

        if ($clauses) {
            $whereSql = ' WHERE ' . implode(' AND ', $clauses);
        }

        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM products' . $whereSql);
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $sort = (string)($_GET['sort'] ?? '');
        $orderSql = match ($sort) {
            'name' => ' ORDER BY name ASC, id ASC',
            'price_asc' => ' ORDER BY price ASC, id ASC',
            'price_desc' => ' ORDER BY price DESC, id ASC',
            'rating' => ' ORDER BY rating DESC, id ASC',
            'terjual' => ' ORDER BY sold_count DESC, id ASC',
            default => ' ORDER BY id ASC',
        };

        $sql = 'SELECT id, category_id, name, slug, price, compare_at_price, stock, sold_count, rating, description, image_key, image_url FROM products'
            . $whereSql
            . $orderSql;

        if (isset($_GET['limit']) && $_GET['limit'] !== '') {
            $limit = max(1, min(100, (int)$_GET['limit']));
            $offset = max(0, (int)($_GET['offset'] ?? 0));
            $sql .= ' LIMIT ? OFFSET ?';
            $params[] = $limit;
            $params[] = $offset;
        }

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = array_map('castProduct', $stmt->fetchAll());
        jsonResponse(['products' => $rows, 'total' => $total]);
    }

    if ($method === 'GET' && preg_match('#^/api/products/(\d+)$#', $path, $m)) {
        $stmt = $pdo->prepare(
            'SELECT id, category_id, name, slug, price, compare_at_price, stock, sold_count, rating, description, image_key, image_url
             FROM products WHERE id = ?'
        );
        $stmt->execute([(int)$m[1]]);
        $row = $stmt->fetch();
        jsonResponse(['product' => $row ? castProduct($row) : null]);
    }

    // ===== Favorites =====
    if ($method === 'GET' && $path === '/api/favorites') {
        $user = requireAuthUser($pdo);
        $stmt = $pdo->prepare(
            'SELECT p.id, p.category_id, p.name, p.slug, p.price, p.compare_at_price, p.stock, p.sold_count, p.rating, p.description, p.image_key
             FROM products p
             INNER JOIN favorites f ON p.id = f.product_id
             WHERE f.user_id = ?
             ORDER BY p.id DESC'
        );
        $stmt->execute([$user['id']]);
        jsonResponse(['favorites' => array_map('castProduct', $stmt->fetchAll())]);
    }

    if ($method === 'POST' && $path === '/api/favorites/toggle') {
        $user = requireAuthUser($pdo);
        $body = getJsonBody();
        $productId = (int)($body['productId'] ?? 0);
        if ($productId <= 0) {
            errorResponse('Product ID tidak valid', 400);
        }

        $check = $pdo->prepare('SELECT id FROM favorites WHERE user_id = ? AND product_id = ?');
        $check->execute([$user['id'], $productId]);
        if ($check->fetch()) {
            $pdo->prepare('DELETE FROM favorites WHERE user_id = ? AND product_id = ?')->execute([$user['id'], $productId]);
            jsonResponse(['favorited' => false]);
        } else {
            $pdo->prepare('INSERT INTO favorites (user_id, product_id) VALUES (?, ?)')->execute([$user['id'], $productId]);
            jsonResponse(['favorited' => true]);
        }
    }

    // ===== Cart =====
    $getOrCreateCartId = static function (PDO $pdo, int $userId): int {
        $stmt = $pdo->prepare('SELECT id FROM carts WHERE user_id = ?');
        $stmt->execute([$userId]);
        $row = $stmt->fetch();
        if ($row) {
            return (int)$row['id'];
        }
        $pdo->prepare('INSERT INTO carts (user_id, created_at) VALUES (?, CURRENT_TIMESTAMP)')->execute([$userId]);
        return (int)$pdo->lastInsertId();
    };

    if ($method === 'GET' && $path === '/api/cart') {
        $user = requireAuthUser($pdo);
        $cartId = $getOrCreateCartId($pdo, $user['id']);
        $stmt = $pdo->prepare(
            'SELECT ci.qty, p.id, p.category_id, p.name, p.slug, p.price, p.compare_at_price,
                    p.stock, p.sold_count, p.rating, p.description, p.image_key
             FROM cart_items ci
             INNER JOIN products p ON ci.product_id = p.id
             WHERE ci.cart_id = ?'
        );
        $stmt->execute([$cartId]);
        $items = [];
        $subtotal = 0.0;
        foreach ($stmt->fetchAll() as $row) {
            $item = castProduct($row);
            $item['qty'] = (int)$row['qty'];
            $item['subtotal'] = $item['price'] * $item['qty'];
            $subtotal += $item['subtotal'];
            $items[] = $item;
        }
        jsonResponse(['items' => $items, 'subtotal' => $subtotal]);
    }

    if ($method === 'POST' && $path === '/api/cart/items') {
        $user = requireAuthUser($pdo);
        $body = getJsonBody();
        $productId = (int)($body['productId'] ?? 0);
        $qty = (int)($body['qty'] ?? 0);

        if ($qty < 1) {
            errorResponse('Jumlah minimal 1', 400);
        }

        $cartId = $getOrCreateCartId($pdo, $user['id']);
        $prodStmt = $pdo->prepare('SELECT stock FROM products WHERE id = ?');
        $prodStmt->execute([$productId]);
        $product = $prodStmt->fetch();
        if (!$product) {
            errorResponse('Produk tidak ditemukan', 404);
        }
        $stock = (int)$product['stock'];

        $existStmt = $pdo->prepare('SELECT id, qty FROM cart_items WHERE cart_id = ? AND product_id = ?');
        $existStmt->execute([$cartId, $productId]);
        $existing = $existStmt->fetch();

        if ($existing) {
            $newQty = (int)$existing['qty'] + $qty;
            if ($newQty > $stock) {
                errorResponse('Stok tidak mencukupi', 400);
            }
            $pdo->prepare('UPDATE cart_items SET qty = ? WHERE id = ?')->execute([$newQty, (int)$existing['id']]);
        } else {
            if ($qty > $stock) {
                errorResponse('Stok tidak mencukupi', 400);
            }
            $pdo->prepare('INSERT INTO cart_items (cart_id, product_id, qty) VALUES (?, ?, ?)')->execute([$cartId, $productId, $qty]);
        }

        jsonResponse(['ok' => true]);
    }

    if ($method === 'PATCH' && preg_match('#^/api/cart/items/(\d+)$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $productId = (int)$m[1];
        $body = getJsonBody();
        $qty = (int)($body['qty'] ?? 0);

        if ($qty < 1) {
            errorResponse('Jumlah minimal 1', 400);
        }

        $cartId = $getOrCreateCartId($pdo, $user['id']);
        $prodStmt = $pdo->prepare('SELECT stock FROM products WHERE id = ?');
        $prodStmt->execute([$productId]);
        $product = $prodStmt->fetch();
        if (!$product) {
            errorResponse('Produk tidak ditemukan', 404);
        }
        if ($qty > (int)$product['stock']) {
            errorResponse('Stok tidak mencukupi', 400);
        }

        $pdo->prepare('UPDATE cart_items SET qty = ? WHERE cart_id = ? AND product_id = ?')->execute([$qty, $cartId, $productId]);
        jsonResponse(['ok' => true]);
    }

    if ($method === 'DELETE' && preg_match('#^/api/cart/items/(\d+)$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $productId = (int)$m[1];
        $cartId = $getOrCreateCartId($pdo, $user['id']);
        $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?')->execute([$cartId, $productId]);
        jsonResponse(['ok' => true]);
    }

    if ($method === 'DELETE' && $path === '/api/cart') {
        $user = requireAuthUser($pdo);
        $stmt = $pdo->prepare('SELECT id FROM carts WHERE user_id = ?');
        $stmt->execute([$user['id']]);
        $cart = $stmt->fetch();
        if ($cart) {
            $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ?')->execute([(int)$cart['id']]);
        }
        jsonResponse(['ok' => true]);
    }

    // ===== Addresses =====
    if ($method === 'GET' && $path === '/api/addresses') {
        $user = requireAuthUser($pdo);
        $stmt = $pdo->prepare(
            'SELECT id, user_id, label, recipient, phone, street, city, postal, is_default
             FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC'
        );
        $stmt->execute([$user['id']]);
        jsonResponse(['addresses' => array_map('castAddress', $stmt->fetchAll())]);
    }

    if ($method === 'POST' && $path === '/api/addresses') {
        $user = requireAuthUser($pdo);
        $body = getJsonBody();
        $label = trim((string)($body['label'] ?? ''));
        $recipient = trim((string)($body['recipient'] ?? ''));
        $phone = trim((string)($body['phone'] ?? ''));
        $street = trim((string)($body['street'] ?? ''));
        $city = trim((string)($body['city'] ?? ''));
        $postal = trim((string)($body['postal'] ?? ''));
        $isDefault = !empty($body['is_default']) ? 1 : 0;

        if ($label === '' || $recipient === '' || $phone === '' || $street === '' || $city === '' || $postal === '') {
            errorResponse('Semua field alamat wajib diisi', 400);
        }

        if ($isDefault === 1) {
            $pdo->prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?')->execute([$user['id']]);
        } else {
            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM addresses WHERE user_id = ? AND is_default = 1');
            $cntStmt->execute([$user['id']]);
            if ((int)$cntStmt->fetchColumn() === 0) {
                $isDefault = 1;
            }
        }

        $pdo->prepare(
            'INSERT INTO addresses (user_id, label, recipient, phone, street, city, postal, is_default)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([$user['id'], $label, $recipient, $phone, $street, $city, $postal, $isDefault]);

        $id = (int)$pdo->lastInsertId();
        $stmt = $pdo->prepare('SELECT id, user_id, label, recipient, phone, street, city, postal, is_default FROM addresses WHERE id = ?');
        $stmt->execute([$id]);
        jsonResponse(['address' => castAddress($stmt->fetch())], 201);
    }

    if ($method === 'PATCH' && preg_match('#^/api/addresses/(\d+)$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $addressId = (int)$m[1];
        $body = getJsonBody();

        $existStmt = $pdo->prepare('SELECT id, is_default FROM addresses WHERE id = ? AND user_id = ?');
        $existStmt->execute([$addressId, $user['id']]);
        $existing = $existStmt->fetch();
        if (!$existing) {
            errorResponse('Alamat tidak ditemukan', 404);
        }

        $allowed = ['label', 'recipient', 'phone', 'street', 'city', 'postal', 'is_default'];
        $fields = [];
        $params = [];

        if (!empty($body['is_default'])) {
            $pdo->prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?')->execute([$user['id']]);
        }

        foreach ($allowed as $col) {
            if (array_key_exists($col, $body) && $body[$col] !== null) {
                if ($col === 'is_default' && (int)$body[$col] === 0 && (int)$existing['is_default'] === 1) {
                    // Keep at least one default if no other default exists
                    $otherStmt = $pdo->prepare('SELECT id FROM addresses WHERE user_id = ? AND id != ? ORDER BY id DESC LIMIT 1');
                    $otherStmt->execute([$user['id'], $addressId]);
                    $other = $otherStmt->fetch();
                    if (!$other) {
                        continue;
                    }
                    $pdo->prepare('UPDATE addresses SET is_default = 1 WHERE id = ?')->execute([(int)$other['id']]);
                }
                $fields[] = "$col = ?";
                $params[] = $col === 'is_default' ? ((int)$body[$col] ? 1 : 0) : trim((string)$body[$col]);
            }
        }

        if ($fields) {
            $params[] = $addressId;
            $params[] = $user['id'];
            $pdo->prepare('UPDATE addresses SET ' . implode(', ', $fields) . ' WHERE id = ? AND user_id = ?')->execute($params);
        }

        $stmt = $pdo->prepare('SELECT id, user_id, label, recipient, phone, street, city, postal, is_default FROM addresses WHERE id = ?');
        $stmt->execute([$addressId]);
        jsonResponse(['address' => castAddress($stmt->fetch())]);
    }

    if ($method === 'DELETE' && preg_match('#^/api/addresses/(\d+)$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $addressId = (int)$m[1];

        $existStmt = $pdo->prepare('SELECT id, is_default FROM addresses WHERE id = ? AND user_id = ?');
        $existStmt->execute([$addressId, $user['id']]);
        $existing = $existStmt->fetch();
        if (!$existing) {
            errorResponse('Alamat tidak ditemukan', 404);
        }

        $pdo->prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')->execute([$addressId, $user['id']]);

        if ((int)$existing['is_default'] === 1) {
            $nextStmt = $pdo->prepare('SELECT id FROM addresses WHERE user_id = ? ORDER BY id DESC LIMIT 1');
            $nextStmt->execute([$user['id']]);
            $next = $nextStmt->fetch();
            if ($next) {
                $pdo->prepare('UPDATE addresses SET is_default = 1 WHERE id = ?')->execute([(int)$next['id']]);
            }
        }

        jsonResponse(['ok' => true]);
    }

    if ($method === 'POST' && preg_match('#^/api/addresses/(\d+)/default$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $addressId = (int)$m[1];

        $existStmt = $pdo->prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ?');
        $existStmt->execute([$addressId, $user['id']]);
        if (!$existStmt->fetch()) {
            errorResponse('Alamat tidak ditemukan', 404);
        }

        $pdo->prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?')->execute([$user['id']]);
        $pdo->prepare('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?')->execute([$addressId, $user['id']]);
        jsonResponse(['ok' => true]);
    }

    // ===== Orders =====
    if ($method === 'GET' && $path === '/api/orders') {
        $user = requireAuthUser($pdo);
        $stmt = $pdo->prepare(
            'SELECT id, order_number, user_id, address_id, address_snapshot, subtotal, shipping, total, payment_method, status, created_at, created_at_ms
             FROM orders WHERE user_id = ? ORDER BY id DESC'
        );
        $stmt->execute([$user['id']]);
        jsonResponse(['orders' => array_map('castOrder', $stmt->fetchAll())]);
    }

    if ($method === 'POST' && $path === '/api/orders') {
        $user = requireAuthUser($pdo);
        $body = getJsonBody();
        $addressId = (int)($body['addressId'] ?? 0);
        $paymentMethod = (string)($body['paymentMethod'] ?? '');
        $rawIdemp = $_SERVER['HTTP_IDEMPOTENCY_KEY'] ?? ($body['idempotencyKey'] ?? '');
        if (!is_string($rawIdemp) || strlen(trim($rawIdemp)) > 128) {
            errorResponse('Kunci checkout tidak valid', 400);
        }
        $idempotencyKey = trim($rawIdemp);

        if ($addressId <= 0) {
            errorResponse('Alamat pengiriman tidak valid', 400);
        }
        if ($paymentMethod !== 'cod' && $paymentMethod !== 'manual_transfer') {
            errorResponse('Metode pembayaran tidak valid', 400);
        }

        $pdo->exec('BEGIN IMMEDIATE');
        try {
            if ($idempotencyKey !== '') {
                $dupStmt = $pdo->prepare(
                    'SELECT id, order_number, user_id, address_id, address_snapshot, subtotal, shipping, total, payment_method, status, created_at, created_at_ms, idempotency_address_id
                     FROM orders WHERE user_id = ? AND idempotency_key = ?'
                );
                $dupStmt->execute([$user['id'], $idempotencyKey]);
                $existingOrder = $dupStmt->fetch();
                $dupStmt->closeCursor();
                if ($existingOrder) {
                    if ($addressId !== (int)$existingOrder['idempotency_address_id'] || $paymentMethod !== $existingOrder['payment_method']) {
                        throw new DomainException('Kunci checkout sudah digunakan untuk pilihan pesanan lain', 409);
                    }
                    unset($existingOrder['idempotency_address_id']);
                    $pdo->exec('COMMIT');
                    jsonResponse(['order' => castOrder($existingOrder)], 200);
                }
            }

            $addrStmt = $pdo->prepare('SELECT label, recipient, phone, street, city, postal FROM addresses WHERE id = ? AND user_id = ?');
            $addrStmt->execute([$addressId, $user['id']]);
            $addressRow = $addrStmt->fetch();
            if (!$addressRow) {
                throw new DomainException('Alamat pengiriman tidak valid');
            }
            $addressSnapshot = json_encode($addressRow, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);

            $cartStmt = $pdo->prepare('SELECT id FROM carts WHERE user_id = ?');
            $cartStmt->execute([$user['id']]);
            $cart = $cartStmt->fetch();
            if (!$cart) {
                throw new DomainException('Keranjang tidak ditemukan');
            }
            $cartId = (int)$cart['id'];

            $itemsStmt = $pdo->prepare(
                'SELECT ci.product_id, ci.qty, p.name, p.price, p.stock
                 FROM cart_items ci
                 INNER JOIN products p ON ci.product_id = p.id
                 WHERE ci.cart_id = ?'
            );
            $itemsStmt->execute([$cartId]);
            $cartItems = $itemsStmt->fetchAll();

            if (count($cartItems) === 0) {
                throw new DomainException('Keranjang kosong');
            }

            $subtotal = 0.0;
            foreach ($cartItems as $item) {
                if ((int)$item['qty'] > (int)$item['stock']) {
                    throw new DomainException('Stok tidak mencukupi untuk ' . $item['name']);
                }
                $subtotal += (float)$item['price'] * (int)$item['qty'];
            }

            $dateStr = date('Ymd');
            $prefix = "PK-{$dateStr}-";
            $seqStmt = $pdo->prepare('SELECT order_number FROM orders WHERE order_number LIKE ? ORDER BY id DESC LIMIT 1');
            $seqStmt->execute([$prefix . '%']);
            $lastNum = $seqStmt->fetchColumn();
            $seq = 1;
            if (is_string($lastNum) && preg_match('/-(\d+)$/', $lastNum, $matches)) {
                $seq = (int)$matches[1] + 1;
            }
            $orderNumber = sprintf('%s%04d', $prefix, $seq);

            $total = $subtotal + SHIPPING_FLAT;
            $nowMs = (int)round(microtime(true) * 1000);

            $orderInsert = $pdo->prepare(
                "INSERT INTO orders (order_number, user_id, address_id, address_snapshot, subtotal, shipping, total, payment_method, status, idempotency_key, idempotency_address_id, created_at, created_at_ms)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'diproses', ?, ?, CURRENT_TIMESTAMP, ?)"
            );
            $orderInsert->execute([
                $orderNumber, $user['id'], $addressId, $addressSnapshot, $subtotal, SHIPPING_FLAT, $total, $paymentMethod,
                $idempotencyKey !== '' ? $idempotencyKey : null, $idempotencyKey !== '' ? $addressId : null, $nowMs,
            ]);
            $orderId = (int)$pdo->lastInsertId();

            $itemInsert = $pdo->prepare(
                'INSERT INTO order_items (order_id, product_id, name_snapshot, unit_price, qty) VALUES (?, ?, ?, ?, ?)'
            );
            $stockUpdate = $pdo->prepare('UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE id = ?');

            foreach ($cartItems as $item) {
                $qty = (int)$item['qty'];
                $pid = (int)$item['product_id'];
                $itemInsert->execute([$orderId, $pid, $item['name'], (float)$item['price'], $qty]);
                $stockUpdate->execute([$qty, $qty, $pid]);
            }

            $pdo->prepare('DELETE FROM cart_items WHERE cart_id = ?')->execute([$cartId]);
            $outStmt = $pdo->prepare(
                'SELECT id, order_number, user_id, address_id, address_snapshot, subtotal, shipping, total, payment_method, status, created_at, created_at_ms
                 FROM orders WHERE id = ?'
            );
            $outStmt->execute([$orderId]);
            $createdOrder = castOrder($outStmt->fetch());
            $outStmt->closeCursor();
            $pdo->exec('COMMIT');
            jsonResponse(['order' => $createdOrder], 201);
        } catch (DomainException $e) {
            $pdo->exec('ROLLBACK');
            errorResponse($e->getMessage(), $e->getCode() === 409 ? 409 : 400);
        } catch (Throwable $e) {
            $pdo->exec('ROLLBACK');
            throw $e;
        }
    }

    if ($method === 'GET' && preg_match('#^/api/orders/(\d+)$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $stmt = $pdo->prepare(
            'SELECT id, order_number, user_id, address_id, address_snapshot, subtotal, shipping, total, payment_method, status, created_at, created_at_ms
             FROM orders WHERE id = ? AND user_id = ?'
        );
        $stmt->execute([(int)$m[1], $user['id']]);
        $row = $stmt->fetch();
        jsonResponse(['order' => $row ? castOrder($row) : null]);
    }

    if ($method === 'POST' && preg_match('#^/api/orders/(\d+)/complete$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $orderId = (int)$m[1];
        $stmt = $pdo->prepare('SELECT id FROM orders WHERE id = ? AND user_id = ?');
        $stmt->execute([$orderId, $user['id']]);
        if (!$stmt->fetch()) {
            errorResponse('Pesanan tidak ditemukan', 404);
        }
        $pdo->prepare("UPDATE orders SET status = 'selesai' WHERE id = ? AND user_id = ?")->execute([$orderId, $user['id']]);
        $outStmt = $pdo->prepare(
            'SELECT id, order_number, user_id, address_id, address_snapshot, subtotal, shipping, total, payment_method, status, created_at, created_at_ms
             FROM orders WHERE id = ?'
        );
        $outStmt->execute([$orderId]);
        jsonResponse(['order' => castOrder($outStmt->fetch())]);
    }

    if ($method === 'GET' && preg_match('#^/api/orders/(\d+)/items$#', $path, $m)) {
        $user = requireAuthUser($pdo);
        $orderId = (int)$m[1];
        $ownerStmt = $pdo->prepare('SELECT id FROM orders WHERE id = ? AND user_id = ?');
        $ownerStmt->execute([$orderId, $user['id']]);
        if (!$ownerStmt->fetch()) {
            jsonResponse(['items' => []]);
        }

        $stmt = $pdo->prepare('SELECT order_id, product_id, name_snapshot, unit_price, qty FROM order_items WHERE order_id = ? ORDER BY id');
        $stmt->execute([$orderId]);
        $items = $stmt->fetchAll();
        foreach ($items as &$item) {
            $item['order_id'] = (int)$item['order_id'];
            $item['product_id'] = (int)$item['product_id'];
            $item['unit_price'] = (float)$item['unit_price'];
            $item['qty'] = (int)$item['qty'];
        }
        jsonResponse(['items' => $items]);
    }

    errorResponse('Endpoint tidak ditemukan', 404);
} catch (Throwable $e) {
    error_log((string)$e);
    errorResponse('Kesalahan server', 500);
}
