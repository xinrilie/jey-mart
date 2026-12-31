import assert from 'node:assert/strict';
import test from 'node:test';
import { clearSession, getSessionToken, getSessionUserId, setSessionToken, setSessionUserId } from '../lib/session.ts';
import { ApiError, createOrder, getCurrentUser, getProductsPage, loginUser, subscribeCartChanges } from '../services/api.ts';

const user = { id: 7, name: 'Budi', email: 'budi@test.local', created_at: '2026-12-27 08:00:00' };

async function withFetch(fakeFetch: typeof fetch, run: () => Promise<void>) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
    await clearSession();
  }
}

test('login stores the session returned by the PHP API', async () => {
  await withFetch(async (input, options) => {
    assert.equal(new URL(String(input)).pathname, '/api/auth/login');
    assert.equal(options?.method, 'POST');
    assert.deepEqual(JSON.parse(String(options?.body)), { email: user.email, password: 'test-password' });
    return Response.json({ user, token: 'test-token' });
  }, async () => {
    assert.deepEqual(await loginUser(user.email, 'test-password'), user);
    assert.equal(await getSessionToken(), 'test-token');
    assert.equal(await getSessionUserId(), user.id);
  });
});

test('profile lookup preserves a saved session during a network failure', async () => {
  await withFetch(async () => { throw new TypeError('Network offline'); }, async () => {
    await setSessionToken('saved-token');
    await setSessionUserId(user.id);
    await assert.rejects(getCurrentUser, /Tidak dapat terhubung/);
    assert.equal(await getSessionToken(), 'saved-token');
    assert.equal(await getSessionUserId(), user.id);
  });
});

test('an expired session is cleared after a 401 response', async () => {
  await withFetch(async () => Response.json({ error: 'Sesi kedaluwarsa' }, { status: 401 }), async () => {
    await setSessionToken('expired-token');
    await setSessionUserId(user.id);
    assert.equal(await getCurrentUser(), null);
    assert.equal(await getSessionToken(), null);
    assert.equal(await getSessionUserId(), null);
  });
});

test('a delayed 401 leaves a newer login intact', async () => {
  await withFetch(async () => {
    await setSessionToken('new-token');
    await setSessionUserId(8);
    return Response.json({ error: 'Sesi kedaluwarsa' }, { status: 401 });
  }, async () => {
    await setSessionToken('old-token');
    assert.equal(await getCurrentUser(), null);
    assert.equal(await getSessionToken(), 'new-token');
    assert.equal(await getSessionUserId(), 8);
  });
});

test('catalog requests forward the filter and pagination and return the server total', async () => {
  const products = [{ id: 4, name: 'Sepatu' }];
  await withFetch(async (input) => {
    const url = new URL(String(input));
    assert.equal(url.pathname, '/api/products');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      search: 'sepatu warna biru', categoryId: '2', sort: 'price_asc', limit: '10', offset: '10',
    });
    return Response.json({ products, total: 11 });
  }, async () => {
    assert.deepEqual(await getProductsPage({
      search: 'sepatu warna biru', categoryId: 2, sort: 'price_asc', limit: 10, offset: 10,
    }), { products, total: 11 });
  });
});

test('checkout retries forward the same key and notify the cart after success', async () => {
  let calls = 0;
  let notifications = 0;
  const order = { id: 17, order_number: 'PK-20261227-0001' };
  const unsubscribe = subscribeCartChanges(() => { notifications += 1; });
  try {
    await withFetch(async (input, options) => {
      assert.equal(new URL(String(input)).pathname, '/api/orders');
      const headers = new Headers(options?.headers);
      assert.equal(headers.get('Authorization'), 'Bearer checkout-token');
      assert.equal(headers.get('Idempotency-Key'), 'checkout-key');
      assert.deepEqual(JSON.parse(String(options?.body)), { addressId: 3, paymentMethod: 'cod', idempotencyKey: 'checkout-key' });
      calls += 1;
      if (calls === 1) throw new TypeError('Connection lost');
      return Response.json({ order });
    }, async () => {
      await setSessionToken('checkout-token');
      const payload = { addressId: 3, paymentMethod: 'cod', idempotencyKey: 'checkout-key' } as const;
      await assert.rejects(createOrder(user.id, payload), /Tidak dapat terhubung/);
      assert.equal(notifications, 0);
      assert.deepEqual(await createOrder(user.id, payload), order);
      assert.equal(notifications, 1);
    });
  } finally {
    unsubscribe();
  }
});

test('checkout conflict is exposed as HTTP 409 to the screen', async () => {
  await withFetch(async () => Response.json({ error: 'Pilihan pesanan berbeda' }, { status: 409 }), async () => {
    await assert.rejects(
      createOrder(user.id, { addressId: 3, paymentMethod: 'manual_transfer', idempotencyKey: 'checkout-key' }),
      (error) => error instanceof ApiError && error.status === 409,
    );
  });
});
