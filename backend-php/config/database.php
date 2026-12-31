<?php
declare(strict_types=1);

const DB_SCHEMA_VERSION = 5;
const DEMO_EMAIL = 'jey@demo';

function isDemoAccountDisabled(string $email): bool
{
    return getenv('APP_ENV') === 'production' && strcasecmp($email, DEMO_EMAIL) === 0;
}

function getDbConnection(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dbPath = getenv('JEYMART_DB_PATH') ?: __DIR__ . '/../data/ecommerce.sqlite';
    $dataDir = dirname($dbPath);
    if (!is_dir($dataDir)) {
        mkdir($dataDir, 0775, true);
    }

    $pdo = new PDO('sqlite:' . $dbPath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec('PRAGMA busy_timeout = 5000');
    initSchemaAndSeed($pdo);

    return $pdo;
}

function getSeedProducts(): array
{
    return [
        [1, 1, 'Smartphone Samsung Galaxy S10', 'smartphone-samsung-galaxy-s10', 3499000, 4299000, 25, 145, 4.8, 'Smartphone flagship dengan layar Dynamic AMOLED 6.1 inci, triple kamera pro-grade, dan performa cepat untuk multitasking maupun gaming.', 'p01'],
        [2, 1, 'Laptop Huawei MateBook X Pro', 'laptop-huawei-matebook-x-pro', 8499000, 9599000, 15, 89, 4.7, 'Laptop ultrabook tipis dengan layar FullView 3K, prosesor Intel Core i5, RAM 16GB, dan SSD 512GB. Ringan dan elegan untuk kerja mobile.', 'p02'],
        [3, 2, 'Kemeja Flanel Kotak Pria', 'kemeja-flanel-kotak-pria', 149000, 219000, 100, 342, 4.5, 'Kemeja flanel motif kotak-kotak biru hitam berbahan katun lembut dan adem. Nyaman dipakai harian maupun semi-formal.', 'p03'],
        [4, 2, 'Sepatu Sneakers Puma Future Rider', 'sepatu-sneakers-puma-future-rider', 699000, 899000, 45, 215, 4.7, 'Sneakers kasual sporty dengan bantalan empuk dan sol ringan anti-selip. Cocok untuk aktivitas harian dan gaya streetwear.', 'p04'],
        [5, 3, 'Microwave Oven Digital 20L', 'microwave-oven-digital-20l', 1199000, 1499000, 14, 78, 4.6, 'Microwave oven digital kapasitas 20 liter dengan panel kontrol presisi, fungsi defrost cepat, dan pemanasan merata untuk dapur modern.', 'p05'],
        [6, 3, 'Panci Stainless Tutup Kaca 24cm', 'panci-stainless-tutup-kaca-24cm', 279000, 399000, 35, 178, 4.6, 'Panci masak stainless steel food-grade 24cm lengkap dengan tutup kaca tempered tahan panas dan gagang ergonomis.', 'p06'],
        [7, 4, 'Serum Wajah Vitamin C 10%', 'serum-wajah-vitamin-c-10', 129000, 199000, 80, 534, 4.8, 'Serum vitamin C 10% untuk mencerahkan wajah dan menyamarkan noda hitam. Formula ringan cepat meresap, cocok untuk semua jenis kulit.', 'p07'],
        [8, 4, 'Parfum Calvin Klein CK One EDT', 'parfum-calvin-klein-ck-one-edt', 459000, 599000, 60, 289, 4.6, 'Parfum Eau de Toilette ikonik dengan aroma citrus segar dan woody yang tahan lama. Cocok dipakai sehari-hari maupun acara spesial.', 'p08'],
        [9, 5, 'Raket Tenis Carbon Pro', 'raket-tenis-carbon-pro', 549000, 749000, 18, 64, 4.7, 'Raket tenis frame carbon ringan dengan sweet spot luas dan kontrol pukulan presisi. Sudah termasuk senar terpasang siap pakai.', 'p09'],
        [10, 5, 'Bola Basket Official Size 7', 'bola-basket-official-size-7', 189000, 259000, 75, 456, 4.8, 'Bola basket ukuran standar Size 7 berbahan kulit komposit dengan grip kuat untuk lapangan indoor maupun outdoor.', 'p10'],
        [11, 1, 'Power Bank 20000mAh Fast Charging', 'power-bank-20000mah', 249000, 349000, 70, 312, 4.6, 'Power bank kapasitas besar 20000mAh dengan fast charging USB-C PD. Dilengkapi indikator baterai digital LED dan kabel braided.', 'p11'],
        [12, 1, 'Wireless Earbuds TWS AirPods', 'wireless-earbuds-tws-airpods', 399000, 549000, 50, 267, 4.7, 'Earbuds TWS nirkabel dengan kualitas audio jernih, koneksi Bluetooth cepat, dan baterai tahan hingga 24 jam bersama charging case.', 'p12'],
        [13, 2, 'Celana Chino Pria Slim Fit', 'celana-chino-pria-slim-fit', 159000, 229000, 90, 198, 4.5, 'Celana chino slim fit warna khaki bahan cotton twill stretch yang rapi dan nyaman. Pas untuk tampilan kantor maupun kasual.', 'p13'],
        [14, 2, 'Tas Ransel Laptop Travel 25L', 'tas-ransel-laptop-travel-25l', 229000, 329000, 40, 143, 4.7, 'Ransel kapasitas 25L bahan tahan air dengan kompartemen laptop 15.6 inci, bantalan punggung empuk, dan saku depan praktis.', 'p14'],
        [15, 3, 'Vacuum Cleaner Mini Wireless', 'vacuum-cleaner-mini-wireless', 349000, 499000, 35, 87, 4.6, 'Vacuum cleaner mini cordless dengan daya hisap kuat dan nozzle sikat. Praktis untuk membersihkan mobil, sofa, dan meja kerja.', 'p15'],
        [16, 5, 'Dumbbell Set Rubber 20kg', 'dumbbell-set-rubber-20kg', 499000, 699000, 25, 67, 4.8, 'Set dumbbell hex berlapis karet 20kg (2x10kg) dengan pegangan chrome anti-slip. Aman untuk lantai rumah dan latihan beban.', 'p16'],
    ];
}

function initSchemaAndSeed(PDO $pdo): void
{
    $version = (int)$pdo->query('PRAGMA user_version')->fetchColumn();
    if ($version >= DB_SCHEMA_VERSION) {
        return;
    }

    $pdo->exec('BEGIN IMMEDIATE');
    try {
        $version = (int)$pdo->query('PRAGMA user_version')->fetchColumn();
        if ($version < DB_SCHEMA_VERSION) {
            migrateSchema($pdo, $version);
            $pdo->exec('PRAGMA user_version = ' . DB_SCHEMA_VERSION);
        }
        $pdo->exec('COMMIT');
    } catch (Throwable $e) {
        $pdo->exec('ROLLBACK');
        throw $e;
    }
}

function migrateSchema(PDO $pdo, int $version): void
{
    if ($version === 1) {
        $cols = $pdo->query("PRAGMA table_info(orders)")->fetchAll();
        $hasSnapshot = false;
        foreach ($cols as $col) {
            if ($col['name'] === 'address_snapshot') {
                $hasSnapshot = true;
                break;
            }
        }
        if (!$hasSnapshot) {
            $pdo->exec("ALTER TABLE orders ADD COLUMN address_snapshot TEXT NOT NULL DEFAULT '{}'");
        }
        $version = 2;
    }

    if ($version === 2 || $version === 3) {
        $prodCols = array_column($pdo->query("PRAGMA table_info(products)")->fetchAll(), 'name');
        if (!in_array('image_url', $prodCols, true)) {
            $pdo->exec('ALTER TABLE products ADD COLUMN image_url TEXT');
        }
        $orderCols = array_column($pdo->query("PRAGMA table_info(orders)")->fetchAll(), 'name');
        if (!in_array('idempotency_key', $orderCols, true)) {
            $pdo->exec('ALTER TABLE orders ADD COLUMN idempotency_key TEXT');
        }
        $pdo->exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_user_idempotency ON orders(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL');
        $version = 4;
    }

    if ($version === 4) {
        $orderCols = array_column($pdo->query('PRAGMA table_info(orders)')->fetchAll(PDO::FETCH_ASSOC), 'name');
        if (!in_array('idempotency_address_id', $orderCols, true)) {
            $pdo->exec('ALTER TABLE orders ADD COLUMN idempotency_address_id INTEGER');
            $pdo->exec('UPDATE orders SET idempotency_address_id = address_id WHERE idempotency_key IS NOT NULL');
        }
        return;
    }

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            security_question TEXT NOT NULL DEFAULT 'Nama hewan peliharaan pertama?',
            security_answer_hash TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS auth_tokens (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS rate_limits (
            rate_key TEXT PRIMARY KEY,
            attempts INTEGER NOT NULL,
            reset_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS addresses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            label TEXT NOT NULL,
            recipient TEXT NOT NULL,
            phone TEXT NOT NULL,
            street TEXT NOT NULL,
            city TEXT NOT NULL,
            postal TEXT NOT NULL,
            is_default INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            slug TEXT NOT NULL UNIQUE
        );

        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY,
            category_id INTEGER NOT NULL REFERENCES categories(id),
            name TEXT NOT NULL,
            slug TEXT NOT NULL UNIQUE,
            price REAL NOT NULL,
            compare_at_price REAL,
            stock INTEGER NOT NULL DEFAULT 0,
            sold_count INTEGER NOT NULL DEFAULT 0,
            rating REAL NOT NULL DEFAULT 0,
            description TEXT NOT NULL,
            image_key TEXT NOT NULL,
            image_url TEXT
        );

        CREATE TABLE IF NOT EXISTS carts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS cart_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
            product_id INTEGER NOT NULL REFERENCES products(id),
            qty INTEGER NOT NULL DEFAULT 1,
            UNIQUE(cart_id, product_id)
        );

        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            product_id INTEGER NOT NULL REFERENCES products(id),
            UNIQUE(user_id, product_id)
        );

        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_number TEXT NOT NULL UNIQUE,
            user_id INTEGER NOT NULL REFERENCES users(id),
            address_id INTEGER REFERENCES addresses(id) ON DELETE SET NULL,
            address_snapshot TEXT NOT NULL DEFAULT '{}',
            subtotal REAL NOT NULL,
            shipping REAL NOT NULL,
            total REAL NOT NULL,
            payment_method TEXT NOT NULL CHECK(payment_method IN ('cod', 'manual_transfer')),
            status TEXT NOT NULL CHECK(status IN ('diproses', 'dikirim', 'selesai')),
            idempotency_key TEXT,
            idempotency_address_id INTEGER,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            created_at_ms INTEGER NOT NULL
        );

        CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_user_idempotency
        ON orders(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
            product_id INTEGER NOT NULL REFERENCES products(id),
            name_snapshot TEXT NOT NULL,
            unit_price REAL NOT NULL,
            qty INTEGER NOT NULL
        );
    ");

    // Seed categories
    $categories = [
        [1, 'Elektronik', 'elektronik'],
        [2, 'Fashion', 'fashion'],
        [3, 'Rumah Tangga', 'rumah-tangga'],
        [4, 'Kecantikan', 'kecantikan'],
        [5, 'Olahraga', 'olahraga'],
    ];
    $catStmt = $pdo->prepare('INSERT OR IGNORE INTO categories (id, name, slug) VALUES (?, ?, ?)');
    foreach ($categories as $cat) {
        $catStmt->execute($cat);
    }

    // Seed products
    $prodStmt = $pdo->prepare(
        'INSERT OR IGNORE INTO products (id, category_id, name, slug, price, compare_at_price, stock, sold_count, rating, description, image_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    foreach (getSeedProducts() as $prod) {
        $prodStmt->execute($prod);
    }

    if (!isDemoAccountDisabled(DEMO_EMAIL)) {
        $insertDemo = $pdo->prepare(
            'INSERT OR IGNORE INTO users (name, email, password_hash, security_question, security_answer_hash)
             VALUES (?, ?, ?, ?, ?)'
        );
        $insertDemo->execute([
            'Jey Demo', DEMO_EMAIL, password_hash('demo123', PASSWORD_DEFAULT),
            'Nama hewan peliharaan pertama?', password_hash('kucing', PASSWORD_DEFAULT),
        ]);
        if ($insertDemo->rowCount() === 1) {
            $pdo->prepare(
                'INSERT INTO addresses (user_id, label, recipient, phone, street, city, postal, is_default)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
            )->execute([(int)$pdo->lastInsertId(), 'Rumah', 'Jey Demo', '081234567890', 'Jl. Merdeka No. 10', 'Surabaya', '60111']);
        }
    }
}
