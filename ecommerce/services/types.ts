// Types for e-commerce backend

export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface Address {
  id: number;
  user_id: number;
  label: string;
  recipient: string;
  phone: string;
  street: string;
  city: string;
  postal: string;
  is_default: number; // 0 or 1
}

export interface Category {
  id: number;
  name: string;
  slug: string;
}

export interface Product {
  id: number;
  category_id: number;
  name: string;
  slug: string;
  price: number;
  compare_at_price?: number;
  stock: number;
  sold_count: number;
  rating: number;
  description: string;
  image_key: string;
  image_url?: string | null;
}

export interface CartItem extends Product {
  qty: number;
  subtotal: number;
}

export interface Favorite {
  user_id: number;
  product_id: number;
}

export interface OrderItemSnapshot {
  name: string;
  unit_price: number;
  qty: number;
}

export interface AddressSnapshot {
  label: string;
  recipient: string;
  phone: string;
  street: string;
  city: string;
  postal: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  address_id: number | null;
  address_snapshot?: AddressSnapshot | null;
  subtotal: number;
  shipping: number;
  total: number;
  payment_method: 'cod' | 'manual_transfer';
  status: 'diproses' | 'dikirim' | 'selesai';
  created_at: string;
  created_at_ms: number;
}

export interface OrderItem {
  order_id: number;
  product_id: number;
  name_snapshot: string;
  unit_price: number;
  qty: number;
}

export type OrderStatus = 'diproses' | 'dikirim' | 'selesai';

export interface ProductFilter {
  search?: string;
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'name' | 'price_asc' | 'price_desc' | 'rating' | 'terjual';
  limit?: number;
  offset?: number;
}
