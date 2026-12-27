import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCart, removeCartItem, updateCartItemQty } from '@/services/api';
import { showAlert } from '@/components/AppAlert';
import type { CartItem } from '@/services/types';
import { productImages } from '@/lib/productImages';
import { fmtRp } from '@/lib/format';
import QtyStepper from '@/components/QtyStepper';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

export default function CartScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setSubtotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const cart = await getCart(user.id);
      setItems(cart.items);
      setSubtotal(cart.subtotal);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat keranjang');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const changeQty = async (item: CartItem, qty: number) => {
    if (!user) return router.push('/login');
    setBusyId(item.id);
    try {
      await updateCartItemQty(user.id, item.id, qty);
      await load();
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Stok tidak mencukupi');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: CartItem) => {
    if (!user) return router.push('/login');
    setBusyId(item.id);
    try {
      await removeCartItem(user.id, item.id);
      await load();
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setBusyId(null);
    }
  };

  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace('/(tabs)/home'); };

  if (!user) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top']}>
        <StatusBar style="dark" />
        <EmptyState title="Masuk dulu untuk melihat keranjang" message="Silakan masuk agar keranjang tersimpan." actionLabel="Masuk" actionHref="/login" />
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top']}>
        <StatusBar style="dark" />
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat keranjang...</Text></View>
      </SafeAreaView>
    );
  }
  if (error) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top']}>
        <StatusBar style="dark" />
        <EmptyState title="Gagal memuat keranjang" message={error} actionLabel="Ke Beranda" actionHref="/(tabs)/home" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={goBack} accessibilityLabel="Kembali">
            <Ionicons name="arrow-back" size={22} color="#222" />
          </Pressable>
          <Text style={styles.headerTitle}>Keranjang</Text>
        </View>
        {items.length === 0 ? (
        <EmptyState title="Keranjang kosong" message="Belum ada produk di keranjang." actionLabel="Lihat Produk" actionHref="/(tabs)/products" />
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const source = productImages[item.image_key] ?? productImages.p01;
              return (
                <View style={styles.card}>
                  <Image source={source} style={styles.thumb} resizeMode="cover" />
                  <View style={styles.info}>
                    <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.price}>{fmtRp(item.price)}</Text>
                    <Text style={styles.sub}>Subtotal: {fmtRp(item.price * item.qty)}</Text>
                    <View style={styles.actions}>
                      <QtyStepper value={item.qty} max={Math.max(1, item.stock)} onChange={(q) => changeQty(item, q)} />
                      <Pressable style={styles.removeBtn} onPress={() => remove(item)} disabled={busyId === item.id} accessibilityLabel="Hapus dari keranjang">
                        <Text style={styles.removeText}>{busyId === item.id ? '...' : 'Hapus'}</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            }}
          />
          <View style={styles.footer}>
            <View>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.total}>{fmtRp(subtotal)}</Text>
            </View>
            <Pressable style={styles.checkoutBtn} onPress={() => router.push('/checkout')}>
              <Text style={styles.checkoutText}>Checkout</Text>
            </Pressable>
          </View>
        </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { color: '#777', fontSize: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEEEEE' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#000' },
  backBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 16, gap: 10 },
  card: { flexDirection: 'row', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#eee' },
  thumb: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#f5f5f5' },
  info: { flex: 1, gap: 3 },
  name: { fontSize: 14, fontWeight: '700', color: '#222' },
  price: { fontSize: 14, fontWeight: '800', color: '#EE4D2D' },
  sub: { fontSize: 12, color: '#777' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  removeBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#f3c1b6', backgroundColor: '#fff5f2' },
  removeText: { color: '#c0392b', fontWeight: '700', fontSize: 13 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#eee' },
  totalLabel: { fontSize: 13, color: '#777' },
  total: { fontSize: 18, fontWeight: '800', color: '#EE4D2D' },
  checkoutBtn: { backgroundColor: '#EE4D2D', borderRadius: 8, paddingHorizontal: 26, paddingVertical: 13 },
  checkoutText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
