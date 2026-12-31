import { Platform } from 'react-native';
import { clearSession, getSessionToken, setSessionToken, setSessionUserId } from '@/lib/session';
import type {
  Address,
  CartItem,
  Category,
  Order,
  OrderItem,
  Product,
  ProductFilter,
  User,
} from './types';

const DEFAULT_API_URL = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';
const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

const SHIPPING_FLAT = 10000;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getSessionToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(`Tidak dapat terhubung ke server PHP (${API_BASE_URL}). Pastikan server PHP berjalan.`);
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error(`Respons server tidak valid (HTTP ${res.status})`);
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token && path !== '/api/auth/login' && token === await getSessionToken()) {
      await clearSession();
    }
    const msg = typeof data.error === 'string' ? data.error : `Permintaan gagal (HTTP ${res.status})`;
    throw new ApiError(msg, res.status);
  }

  return data as T;
}

// ===== Auth =====

export async function registerUser({
  name,
  email,
  password,
  securityQuestion = 'Nama hewan peliharaan pertama?',
  securityAnswer,
}: {
  name: string;
  email: string;
  password: string;
  securityQuestion?: string;
  securityAnswer: string;
}): Promise<User> {
  const data = await request<{ user: User; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, securityQuestion, securityAnswer }),
  });
  await Promise.all([setSessionToken(data.token), setSessionUserId(data.user.id)]);
  return data.user;
}

export async function loginUser(email: string, password: string): Promise<User | null> {
  try {
    const data = await request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await Promise.all([setSessionToken(data.token), setSessionUserId(data.user.id)]);
    return data.user;
  } catch (e) {
    if (e instanceof Error && /email atau kata sandi salah/i.test(e.message)) {
      return null;
    }
    throw e;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignore network error during logout; local session still cleared
  } finally {
    await clearSession();
  }
}

export async function getSecurityQuestion(email: string): Promise<string> {
  const data = await request<{ securityQuestion: string }>(
    `/api/auth/security-question?email=${encodeURIComponent(email)}`
  );
  return data.securityQuestion;
}

export async function resetPassword(
  email: string,
  securityAnswer: string,
  newPassword: string
): Promise<boolean> {
  try {
    await request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, securityAnswer, newPassword }),
    });
    return true;
  } catch (e) {
    if (e instanceof Error && /jawaban keamanan salah|email tidak ditemukan/i.test(e.message)) {
      return false;
    }
    throw e;
  }
}

export async function getCurrentUser(_userId?: number): Promise<User | null> {
  const token = await getSessionToken();
  if (!token) return null;
  try {
    const data = await request<{ user: User }>('/api/auth/me');
    return data.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function updateProfile(_userId: number, { name }: { name: string }): Promise<User | null> {
  const data = await request<{ user: User }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
  return data.user;
}

// ===== Categories =====

export async function getCategories(): Promise<Category[]> {
  const data = await request<{ categories: Category[] }>('/api/categories');
  return data.categories;
}

// ===== Products =====

export async function getProductsPage(filter?: ProductFilter): Promise<{ products: Product[]; total: number }> {
  const params = new URLSearchParams();
  if (filter?.search) params.set('search', filter.search);
  if (filter?.categoryId !== undefined) params.set('categoryId', String(filter.categoryId));
  if (filter?.minPrice !== undefined) params.set('minPrice', String(filter.minPrice));
  if (filter?.maxPrice !== undefined) params.set('maxPrice', String(filter.maxPrice));
  if (filter?.sort) params.set('sort', filter.sort);
  if (filter?.limit !== undefined) params.set('limit', String(filter.limit));
  if (filter?.offset !== undefined) params.set('offset', String(filter.offset));
  const qs = params.toString();
  const data = await request<{ products: Product[]; total?: number }>(`/api/products${qs ? `?${qs}` : ''}`);
  return { products: data.products, total: data.total ?? data.products.length };
}

export async function getProducts(filter?: ProductFilter): Promise<Product[]> {
  const { products } = await getProductsPage(filter);
  return products;
}

export async function getProductById(id: number): Promise<Product | null> {
  const data = await request<{ product: Product | null }>(`/api/products/${id}`);
  return data.product;
}

export async function getFeaturedProducts(limit: number = 4): Promise<Product[]> {
  const data = await request<{ products: Product[] }>(`/api/products/featured?limit=${limit}`);
  return data.products;
}

// ===== Favorites =====

export async function toggleFavorite(_userId: number, productId: number): Promise<boolean> {
  const data = await request<{ favorited: boolean }>('/api/favorites/toggle', {
    method: 'POST',
    body: JSON.stringify({ productId }),
  });
  return data.favorited;
}

export async function getFavorites(_userId: number): Promise<Product[]> {
  const data = await request<{ favorites: Product[] }>('/api/favorites');
  return data.favorites;
}

// ===== Cart =====

const cartListeners = new Set<() => void>();

export function subscribeCartChanges(listener: () => void): () => void {
  cartListeners.add(listener);
  return () => {
    cartListeners.delete(listener);
  };
}

function notifyCartChanged(): void {
  cartListeners.forEach((listener) => listener());
}

export async function getCart(_userId: number): Promise<{ items: CartItem[]; subtotal: number }> {
  return request<{ items: CartItem[]; subtotal: number }>('/api/cart');
}

export async function addToCart(_userId: number, productId: number, qty: number): Promise<void> {
  await request('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, qty }),
  });
  notifyCartChanged();
}

export async function updateCartItemQty(_userId: number, productId: number, qty: number): Promise<void> {
  await request(`/api/cart/items/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ qty }),
  });
  notifyCartChanged();
}

export async function removeCartItem(_userId: number, productId: number): Promise<void> {
  await request(`/api/cart/items/${productId}`, {
    method: 'DELETE',
  });
  notifyCartChanged();
}

export async function clearCart(_userId: number): Promise<void> {
  await request('/api/cart', {
    method: 'DELETE',
  });
  notifyCartChanged();
}

// ===== Orders =====

export async function createOrder(
  _userId: number,
  { addressId, paymentMethod, idempotencyKey }: { addressId: number; paymentMethod: 'cod' | 'manual_transfer'; idempotencyKey?: string }
): Promise<Order> {
  const headers: Record<string, string> = {};
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }
  const data = await request<{ order: Order }>('/api/orders', {
    method: 'POST',
    headers,
    body: JSON.stringify({ addressId, paymentMethod, idempotencyKey }),
  });
  notifyCartChanged();
  return data.order;
}

export async function getOrders(_userId: number): Promise<Order[]> {
  const data = await request<{ orders: Order[] }>('/api/orders');
  return data.orders;
}

export async function getOrderById(id: number, _userId: number): Promise<Order | null> {
  const data = await request<{ order: Order | null }>(`/api/orders/${id}`);
  return data.order;
}

export async function getOrderItems(orderId: number, _userId?: number): Promise<OrderItem[]> {
  const data = await request<{ items: OrderItem[] }>(`/api/orders/${orderId}/items`);
  return data.items;
}

export async function completeOrder(orderId: number): Promise<Order> {
  const data = await request<{ order: Order }>(`/api/orders/${orderId}/complete`, {
    method: 'POST',
  });
  return data.order;
}

// ===== Addresses =====

export async function getAddresses(_userId: number): Promise<Address[]> {
  const data = await request<{ addresses: Address[] }>('/api/addresses');
  return data.addresses;
}

export async function createAddress(
  _userId: number,
  payload: Omit<Address, 'id' | 'user_id'>
): Promise<Address> {
  const data = await request<{ address: Address }>('/api/addresses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.address;
}

export async function updateAddress(
  _userId: number,
  addressId: number,
  updates: Partial<Address>
): Promise<Address | null> {
  const data = await request<{ address: Address | null }>(`/api/addresses/${addressId}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return data.address;
}

export async function deleteAddress(_userId: number, addressId: number): Promise<void> {
  await request(`/api/addresses/${addressId}`, {
    method: 'DELETE',
  });
}

export async function setDefaultAddress(_userId: number, addressId: number): Promise<void> {
  await request(`/api/addresses/${addressId}/default`, {
    method: 'POST',
  });
}

// ===== Helper =====

export function computeTrackingStatus(order: Order, nowMs: number): 'diproses' | 'dikirim' | 'selesai' {
  if (order.status === 'selesai') return 'selesai';
  const createdAt =
    order.created_at_ms ??
    new Date(order.created_at.endsWith('Z') ? order.created_at : `${order.created_at}Z`).getTime();
  const elapsed = nowMs - createdAt;

  if (elapsed < 2 * 60 * 1000) return 'diproses';
  if (elapsed < 5 * 60 * 1000) return 'dikirim';
  return 'selesai';
}

export { API_BASE_URL, SHIPPING_FLAT };
