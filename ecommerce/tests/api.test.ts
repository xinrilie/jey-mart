import test from 'node:test';
import assert from 'node:assert/strict';
import { TestDatabase } from './helpers.ts';
import * as api from '../services/api.ts';

async function fresh() {
  const db = new TestDatabase();
  api.setDatabase(db as never);
  await api.initDatabase();
  return db;
}

async function userWithAddress(email = 'a@test.local') {
  const user = await api.registerUser({
    name: 'User Test',
    email,
    password: 'rahasia1',
    securityQuestion: 'Nama hewan?',
    securityAnswer: 'kucing',
  });
  const address = await api.createAddress(user.id, {
    label: 'Rumah', recipient: 'User Test', phone: '08123',
    street: 'Jl. Test 1', city: 'Jakarta', postal: '12345', is_default: 1,
  });
  return { user, address };
}

function localDateStr(d = new Date()) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

test('foreign keys aktif dan cascade user bekerja', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  await api.addToCart(user.id, 1, 1);
  await api.toggleFavorite(user.id, 1);

  const fk = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
  assert.equal(fk?.foreign_keys, 1);

  await db.runAsync('DELETE FROM users WHERE id = ?', user.id);
  const addresses = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM addresses WHERE id = ?', address.id);
  const carts = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM cart_items WHERE product_id = 1 AND cart_id NOT IN (SELECT id FROM carts)');
  assert.equal(addresses?.n, 0);
  assert.equal(carts?.n, 0);
});

test('nomor order tidak tabrakan saat order dibuat lewat tengah malam WIB', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  await api.addToCart(user.id, 1, 1);

  const today = localDateStr();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await db.runAsync(
    `INSERT INTO orders (order_number, user_id, address_id, subtotal, shipping, total, payment_method, status, created_at, created_at_ms)
     VALUES (?, ?, ?, 100, 10000, 10100, 'cod', 'diproses', ?, ?)`,
    `PK-${today}-0001`, user.id, address.id, `${yesterday} 17:30:00`, Date.now(),
  );

  const order = await api.createOrder(user.id, { addressId: address.id, paymentMethod: 'cod' });
  assert.equal(order.order_number, `PK-${today}-0002`);
});

test('getOrderItems hanya untuk pemilik order', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  await api.addToCart(user.id, 1, 1);
  const order = await api.createOrder(user.id, { addressId: address.id, paymentMethod: 'cod' });
  const other = await api.registerUser({
    name: 'Other', email: 'other@test.local', password: 'rahasia1',
    securityQuestion: 'Q', securityAnswer: 'A',
  });

  const owned = await api.getOrderItems(order.id, user.id);
  const stolen = await api.getOrderItems(order.id, other.id);
  assert.equal(owned.length, 1);
  assert.equal(stolen.length, 0);
});

test('createOrder menolak alamat milik user lain', async () => {
  await fresh();
  const { address } = await userWithAddress();
  const other = await api.registerUser({
    name: 'Other', email: 'other@test.local', password: 'rahasia1',
    securityQuestion: 'Q', securityAnswer: 'A',
  });
  await api.addToCart(other.id, 1, 1);
  await assert.rejects(
    api.createOrder(other.id, { addressId: address.id, paymentMethod: 'cod' }),
    /alamat/i,
  );
});

test('password baru di-hash berulang dan reset butuh jawaban keamanan', async () => {
  const db = await fresh();
  const user = await api.registerUser({
    name: 'Reset Test', email: 'reset@test.local', password: 'rahasia1',
    securityQuestion: 'Nama hewan?', securityAnswer: 'kucing',
  });
  const row = await db.getFirstAsync<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', user.id);
  assert.match(row?.password_hash ?? '', /^sha256\$\d+\$/);

  assert.equal(await api.getSecurityQuestion('reset@test.local'), 'Nama hewan?');
  const wrong = await api.resetPassword('reset@test.local', 'anjing', 'baru123');
  assert.equal(wrong, false);
  assert.ok(await api.loginUser('reset@test.local', 'rahasia1'));

  const ok = await api.resetPassword('reset@test.local', 'kucing', 'baru123');
  assert.equal(ok, true);
  assert.equal(await api.loginUser('reset@test.local', 'rahasia1'), null);
  assert.ok(await api.loginUser('reset@test.local', 'baru123'));
});

test('register menolak password pendek', async () => {
  await fresh();
  await assert.rejects(api.registerUser({
    name: 'X', email: 'x@test.local', password: '123',
    securityQuestion: 'Q', securityAnswer: 'A',
  }), /6 karakter/i);
});

test('updateAddress abaikan kolom asing dan selalu sisakan satu default', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  const second = await api.createAddress(user.id, {
    label: 'Kantor', recipient: 'User Test', phone: '08123',
    street: 'Jl. Test 2', city: 'Jakarta', postal: '12345', is_default: 0,
  });

  const updated = await api.updateAddress(user.id, address.id, { label: 'Rumah Baru', foo: 'bar' } as never);
  assert.equal(updated?.label, 'Rumah Baru');

  await api.updateAddress(user.id, address.id, { is_default: 0 });
  const def = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ? AND is_default = 1', user.id);
  assert.equal(def?.n, 1);
  assert.ok(second.id > 0);
});

test('setDefaultAddress dengan id salah tidak menghapus default', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  await api.setDefaultAddress(user.id, 999999);
  const row = await db.getFirstAsync<{ is_default: number }>('SELECT is_default FROM addresses WHERE id = ?', address.id);
  assert.equal(row?.is_default, 1);
});

test('hapus alamat default mempromosikan alamat lain', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  await api.createAddress(user.id, {
    label: 'Kantor', recipient: 'User Test', phone: '08123',
    street: 'Jl. Test 2', city: 'Jakarta', postal: '12345', is_default: 0,
  });
  await api.deleteAddress(user.id, address.id);
  const rows = await db.getAllAsync<{ is_default: number }>('SELECT is_default FROM addresses WHERE user_id = ?', user.id);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].is_default, 1);
});

test('alamat yang dipakai order tidak bisa dihapus', async () => {
  await fresh();
  const { user, address } = await userWithAddress();
  await api.addToCart(user.id, 1, 1);
  await api.createOrder(user.id, { addressId: address.id, paymentMethod: 'cod' });
  await assert.rejects(api.deleteAddress(user.id, address.id), /pesanan/i);
});

test('status order tersimpan di DB mengikuti waktu', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  await api.addToCart(user.id, 1, 1);
  const order = await api.createOrder(user.id, { addressId: address.id, paymentMethod: 'cod' });
  await db.runAsync('UPDATE orders SET created_at_ms = ? WHERE id = ?', Date.now() - 6 * 60 * 1000, order.id);

  const orders = await api.getOrders(user.id);
  assert.equal(orders[0].status, 'selesai');
  const row = await db.getFirstAsync<{ status: string }>('SELECT status FROM orders WHERE id = ?', order.id);
  assert.equal(row?.status, 'selesai');

  const one = await api.getOrderById(order.id, user.id);
  assert.equal(one?.status, 'selesai');
});

test('stock kurang membatalkan order tanpa mengubah stok', async () => {
  const db = await fresh();
  const { user, address } = await userWithAddress();
  const cart = await db.runAsync('INSERT INTO carts (user_id) VALUES (?)', user.id);
  await db.runAsync('INSERT INTO cart_items (cart_id, product_id, qty) VALUES (?, 9, 99)', cart.lastInsertRowId);
  await assert.rejects(api.createOrder(user.id, { addressId: address.id, paymentMethod: 'cod' }), /stock/i);
  const stock = await db.getFirstAsync<{ stock: number }>('SELECT stock FROM products WHERE id = 9');
  assert.equal(stock?.stock, 8);
  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM orders WHERE user_id = ?', user.id);
  assert.equal(count?.n, 0);
});

test('nama produk 11 sudah bersih', async () => {
  await fresh();
  const product = await api.getProductById(11);
  assert.equal(product?.name, 'Power Bank 20000mAh');
});
