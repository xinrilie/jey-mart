import type { SQLiteDatabase } from 'expo-sqlite';

// Seeded data
const CATEGORIES = [
  { id: 1, name: 'Elektronik', slug: 'elektronik' },
  { id: 2, name: 'Fashion', slug: 'fashion' },
  { id: 3, name: 'Rumah Tangga', slug: 'rumah-tangga' },
  { id: 4, name: 'Kecantikan', slug: 'kecantikan' },
  { id: 5, name: 'Olahraga', slug: 'olahraga' },
];

const PRODUCTS = [
  { id: 1, category_id: 1, name: 'Smartphone Xiaomi Redmi Note 13', slug: 'smartphone-xiaomi-redmi-note-13', price: 2499000, compare_at_price: 2799000, stock: 25, sold_count: 145, rating: 4.7, description: 'Smartphone flagship dengan layar AMOLED 6.67 inci dan kamera 108MP. Performa kencang dengan chip Snapdragon 695.', image_key: 'p01' },
  { id: 2, category_id: 1, name: 'Laptop ASUS Vivobook 15', slug: 'laptop-asus-vivobook-15', price: 5499000, compare_at_price: 6299000, stock: 15, sold_count: 89, rating: 4.5, description: 'Laptop tipis dan ringan dengan processor Intel Core i5-1235U, RAM 8GB, SSD 512GB. Cocok untuk kerja dan belajar.', image_key: 'p02' },
  { id: 3, category_id: 2, name: 'Baju Kaos Polos Lengan Panjang', slug: 'baju-kaos-polos-lengan-panjang', price: 89000, compare_at_price: 129000, stock: 100, sold_count: 342, rating: 4.3, description: 'Kaos polos berkualitas high thread count, adem dan nyaman dipakai sehari-hari. Tersedia berbagai ukuran.', image_key: 'p03' },
  { id: 4, category_id: 2, name: 'Sepatu Sneakers Pria', slug: 'sepatu-sneakers-pria', price: 299000, compare_at_price: 459000, stock: 45, sold_count: 215, rating: 4.6, description: 'Sneakers stylish untuk pria dengan desain minimalis. Sol empuk dan tahan lama, perfect untuk aktivitas sehari-hari.', image_key: 'p04' },
  { id: 5, category_id: 3, name: 'Mesin Cuci LG Top Load 7kg', slug: 'mesin-cuci-lg-top-load-7kg', price: 1899000, compare_at_price: 2299000, stock: 10, sold_count: 56, rating: 4.4, description: 'Mesin cuci top load 7kg dengan teknologi Inverter Motor yang hemat energi dan tahan lama. Dilengkapi berbagai program cuci.', image_key: 'p05' },
  { id: 6, category_id: 3, name: 'Set Perlengkapan Dapur Premium', slug: 'set-perlengkapan-dapur-premium', price: 459000, compare_at_price: 699000, stock: 30, sold_count: 178, rating: 4.5, description: 'Set alat masak non-stick berkualitas tinggi. Panci, wajan, dan sendok spatula all-in-one untuk dapur modern.', image_key: 'p06' },
  { id: 7, category_id: 4, name: 'Serum Wajah Vitamin C 10%', slug: 'serum-wajah-vitamin-c-10', price: 129000, compare_at_price: 199000, stock: 80, sold_count: 534, rating: 4.8, description: 'Serum vitamin C 10% untuk mencerahkan wajah dan mengurangi noda hitam. Formula ringan tidak lengket, cocok untuk semua jenis kulit.', image_key: 'p07' },
  { id: 8, category_id: 4, name: 'Parfum Pria Eau de Toilette', slug: 'parfum-pria-eau-de-toilette', price: 159000, compare_at_price: 249000, stock: 60, sold_count: 289, rating: 4.2, description: 'Parfum pria dengan aroma woody spicy yang tahan lama. Kemasan elegan, perfect untuk hadiah atau penggunaan pribadi.', image_key: 'p08' },
  { id: 9, category_id: 5, name: 'Treadmill Lipat Listrik', slug: 'treadmill-lipat-listrik', price: 2999000, compare_at_price: 3999000, stock: 8, sold_count: 23, rating: 4.6, description: 'Treadmill listrik dengan motor 2.5HP, kecepatan 0-12km/jam, 12 program latihan. Design lipat hemat ruang.', image_key: 'p09' },
  { id: 10, category_id: 5, name: 'Yoga Mat Premium Non-Slip', slug: 'yoga-mat-premium-non-slip', price: 99000, compare_at_price: 149000, stock: 120, sold_count: 456, rating: 4.7, description: 'Yoga mat tebal 6mm dengan permukaan non-slip. Anti-slide dan empuk untuk kenyamanan penuh saat berlatih.', image_key: 'p10' },
  { id: 11, category_id: 1, name: 'Power Bank 20000mAh Fast Charging', slug: 'power-bank-20000mah', price: 249000, compare_at_price: 349000, stock: 70, sold_count: 312, rating: 4.5, description: 'Power bank kapasitas besar 20000mAh dengan fast charging USB-C. Dilengkapi 2 port output dan LED indicator.', image_key: 'p11' },
  { id: 12, category_id: 1, name: 'Wireless Earbuds TWS Pro', slug: 'wireless-earbuds-tws-pro', price: 179000, compare_at_price: 299000, stock: 50, sold_count: 267, rating: 4.4, description: 'Earbuds TWS dengan active noise cancellation, bass kuat, dan tahan air IPX5. Baterai tahan hingga 24 jam dengan case.', image_key: 'p12' },
  { id: 13, category_id: 2, name: 'Celana Chino Pria Slim Fit', slug: 'celana-chino-pria-slim-fit', price: 129000, compare_at_price: 199000, stock: 90, sold_count: 198, rating: 4.3, description: 'Celana chino slim fit dengan kain berkualitas anti kerut. Cocok untuk formal maupun casual look.', image_key: 'p13' },
  { id: 14, category_id: 2, name: 'Tas Ransel Pria Travel', slug: 'tas-ransel-pria-travel', price: 189000, compare_at_price: 289000, stock: 40, sold_count: 143, rating: 4.6, description: 'Ransel kapasitas besar 25L dengan compartemen laptop, tahan air, dan strap nyaman. Stylish untuk travel atau daily use.', image_key: 'p14' },
  { id: 15, category_id: 3, name: 'Vacuum Cleaner Mini Wireless', slug: 'vacuum-cleaner-mini-wireless', price: 349000, compare_at_price: 499000, stock: 35, sold_count: 87, rating: 4.5, description: 'Vacuum cleaner mini wireless dengan daya hisap kuat. Cocok untuk membersihkan mobil, rumah, dan keyboard.', image_key: 'p15' },
  { id: 16, category_id: 5, name: 'Dumbbell Set Rubber 20kg', slug: 'dumbbell-set-rubber-20kg', price: 499000, compare_at_price: 699000, stock: 25, sold_count: 67, rating: 4.7, description: 'Set dumbbell rubber 20kg (2x10kg) dengan handle ergonomic dan pelindung lantai. Ideal untuk home gym.', image_key: 'p16' },
];

// Password for demo user: demo123
const DEMO_PASSWORD_HASH = 'aa74e7db34b6552ffe2cd4dcc11adc9b7051c7addc234bf83e62c8c1c9f4c682';
const DEMO_PASSWORD_SALT = 'b9bf63c62cff0b148fa38700a3dcb0fe';

async function step<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`[db:${label}] ${msg || '(worker error empty — cek crossOriginIsolated/OPFS)'}`);
  }
}

export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  return step('init', () => initDatabaseInner(db));
}

async function initDatabaseInner(db: SQLiteDatabase): Promise<void> {
  const versionResult = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = versionResult?.user_version ?? 0;

  if (currentVersion >= 2) {
    return; // Already migrated
  }

  // Migrate to version 2: add created_at_ms (epoch) to orders for proper timezone handling
  if (currentVersion === 1) {
    await db.execAsync(`ALTER TABLE orders ADD COLUMN created_at_ms INTEGER`);
    // Backfill: convert existing CURRENT_TIMESTAMP to epoch ms
    await db.execAsync(`
      UPDATE orders SET created_at_ms = 
        CASE 
          WHEN created_at IS NOT NULL THEN 
            CAST(strftime('%s', created_at) * 1000 AS INTEGER)
          ELSE NULL 
        END
    `);
    await db.execAsync(`PRAGMA user_version = 2`);
    return;
  }

  // Create tables (no WAL pragma: wa-sqlite web VFS does not support it well)
  await step('create-tables', () => db.execAsync(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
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
  image_key TEXT NOT NULL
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
  address_id INTEGER NOT NULL REFERENCES addresses(id),
  subtotal REAL NOT NULL,
  shipping REAL NOT NULL,
  total REAL NOT NULL,
  payment_method TEXT NOT NULL CHECK(payment_method IN ('cod', 'manual_transfer')),
  status TEXT NOT NULL CHECK(status IN ('diproses', 'dikirim', 'selesai')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at_ms INTEGER
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL,
  name_snapshot TEXT NOT NULL,
  unit_price REAL NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1
);
  `));

  // Seed data (only when version is 0)
  if (currentVersion === 0) {
    // Insert categories
    for (const cat of CATEGORIES) {
      await db.runAsync(
        'INSERT INTO categories (id, name, slug) VALUES (?, ?, ?)',
        cat.id,
        cat.name,
        cat.slug
      );
    }

    // Insert products
    for (const prod of PRODUCTS) {
      await db.runAsync(
        `INSERT INTO products (id, category_id, name, slug, price, compare_at_price, stock, sold_count, rating, description, image_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        prod.id,
        prod.category_id,
        prod.name,
        prod.slug,
        prod.price,
        prod.compare_at_price ?? null,
        prod.stock,
        prod.sold_count,
        prod.rating,
        prod.description,
        prod.image_key
      );
    }

    // Insert demo user with salted SHA-256 password
    await db.runAsync(
      `INSERT INTO users (id, name, email, password_hash, salt, created_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      1,
      'Demo User',
      'jey@demo',
      DEMO_PASSWORD_HASH,
      DEMO_PASSWORD_SALT
    );

    // Insert default address for demo user
    await db.runAsync(
      `INSERT INTO addresses (id, user_id, label, recipient, phone, street, city, postal, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      1,
      1,
      'Rumah',
      'Demo User',
      '081234567890',
      'Jl. Merdeka No. 123',
      'Jakarta',
      '12345',
      1
    );
  }

  // Fresh install already includes created_at_ms (v2 schema)
  await db.execAsync(`PRAGMA user_version = 2`);
}
