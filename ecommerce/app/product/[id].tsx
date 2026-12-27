import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { addToCart, getFavorites, getProductById, toggleFavorite } from '@/services/api';
import type { Product } from '@/services/types';
import { productImages } from '@/lib/productImages';
import { fmtRp } from '@/lib/format';
import { showAlert } from '@/components/AppAlert';
import QtyStepper from '@/components/QtyStepper';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

export default function ProductDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const productId = Number(params.id);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [isFav, setIsFav] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await getProductById(productId);
        if (!alive) return;
        if (!data) {
          setError('Produk tidak ditemukan');
          return;
        }
        setProduct(data);
        setQty(1);
        if (user) {
          const favs = await getFavorites(user.id);
          if (alive) setIsFav(favs.some((f) => f.id === data.id));
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Gagal memuat produk');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, user?.id]);

  const requireLogin = () => {
    router.push('/login');
    return false;
  };

  const onFavorite = async () => {
    if (!product) return;
    if (!user) return requireLogin();
    try {
      const result = await toggleFavorite(user.id, product.id);
      setIsFav(result);
      setFeedback(result ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit');
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    }
  };

  const onShare = async () => {
    if (!product) return;
    await Clipboard.setStringAsync(`${product.name} — ${fmtRp(product.price)}`);
    setFeedback('Teks produk disalin');
  };

  const onChat = () => {
    if (!product) return;
    router.push({ pathname: '/chat/[productId]', params: { productId: String(product.id) } });
  };

  const onAddToCart = async () => {
    if (!product) return;
    if (!user) return requireLogin();
    setBusy(true);
    try {
      await addToCart(user.id, product.id, qty);
      setFeedback('Produk ditambahkan ke keranjang');
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Stok tidak mencukupi');
    } finally {
      setBusy(false);
    }
  };

  const onBuyNow = async () => {
    if (!product) return;
    if (!user) return requireLogin();
    setBusy(true);
    try {
      await addToCart(user.id, product.id, qty);
      router.push('/checkout');
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Stok tidak mencukupi');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat produk...</Text></View>;
  }
  if (error || !product) {
    return <EmptyState title="Produk tidak ditemukan" message={error ?? undefined} actionLabel="Ke Beranda" actionHref="/(tabs)/home" />;
  }

  const source = productImages[product.image_key] ?? productImages.p01;
  const outOfStock = product.stock <= 0;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Image source={source} style={styles.image} resizeMode="cover" />
        <View style={styles.row}>
          <Text style={styles.name}>{product.name}</Text>
        </View>
        <Text style={styles.price}>{fmtRp(product.price)}</Text>
        <Text style={styles.meta}>{'★'} {product.rating.toFixed(1)} | Terjual {product.sold_count}</Text>
        <Text style={styles.stock}>{outOfStock ? 'Stok habis' : `Stok: ${product.stock}`}</Text>

        <View style={styles.iconRow}>
          <Pressable style={styles.iconBtn} onPress={onFavorite} accessibilityLabel="Favorit">
            <Text style={[styles.heart, isFav && styles.heartActive]}>{'♥'}</Text>
            <Text style={styles.iconLabel}>Favorit</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={onShare} accessibilityLabel="Bagikan">
            <View style={styles.shareIcon}><View style={styles.shareBox} /></View>
            <Text style={styles.iconLabel}>Bagikan</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={onChat} accessibilityLabel="Chat penjual">
            <View style={styles.chatIcon}><View style={styles.chatDot} /><View style={styles.chatDot} /><View style={styles.chatDot} /></View>
            <Text style={styles.iconLabel}>Chat</Text>
          </Pressable>
        </View>

        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

        <View style={styles.qtyRow}>
          <Text style={styles.qtyLabel}>Jumlah</Text>
          <QtyStepper value={qty} onChange={setQty} min={1} max={Math.max(1, product.stock)} />
        </View>
        {outOfStock ? <Text style={styles.error}>Stok habis, tidak bisa ditambahkan.</Text> : null}

        <Text style={styles.section}>Deskripsi</Text>
        <Text style={styles.desc}>{product.description}</Text>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={[styles.cartBtn, (busy || outOfStock) && styles.disabled]} onPress={onAddToCart} disabled={busy || outOfStock}>
          <Text style={styles.cartBtnText}>+ Keranjang</Text>
        </Pressable>
        <Pressable style={[styles.buyBtn, (busy || outOfStock) && styles.disabled]} onPress={onBuyNow} disabled={busy || outOfStock}>
          <Text style={styles.buyBtnText}>Beli Sekarang</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { paddingBottom: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#fff' },
  muted: { color: '#777', fontSize: 14 },
  image: { width: '100%', height: 320, backgroundColor: '#f5f5f5' },
  row: { paddingHorizontal: 16, paddingTop: 14 },
  name: { fontSize: 20, fontWeight: '800', color: '#222' },
  price: { paddingHorizontal: 16, marginTop: 8, fontSize: 22, fontWeight: '800', color: '#EE4D2D' },
  meta: { paddingHorizontal: 16, marginTop: 6, fontSize: 14, color: '#666' },
  stock: { paddingHorizontal: 16, marginTop: 4, fontSize: 13, color: '#888' },
  iconRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 16 },
  iconBtn: { alignItems: 'center', justifyContent: 'center', width: 72, paddingVertical: 10, borderWidth: 1, borderColor: '#eee', borderRadius: 10, backgroundColor: '#fafafa', gap: 4 },
  iconLabel: { fontSize: 12, fontWeight: '600', color: '#555' },
  heart: { fontSize: 22, color: '#bbb', lineHeight: 24 },
  heartActive: { color: '#EE4D2D' },
  shareIcon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  shareBox: { width: 15, height: 15, borderWidth: 2, borderColor: '#EE4D2D', borderRadius: 3 },
  chatIcon: { flexDirection: 'row', gap: 3, width: 22, height: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#EE4D2D', borderRadius: 6, paddingHorizontal: 3 },
  chatDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#EE4D2D' },
  feedback: { marginHorizontal: 16, marginTop: 12, color: '#1e7d32', fontSize: 14, fontWeight: '600' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 18 },
  qtyLabel: { fontSize: 15, fontWeight: '700', color: '#222' },
  error: { paddingHorizontal: 16, marginTop: 8, color: '#c0392b', fontSize: 13 },
  section: { paddingHorizontal: 16, marginTop: 20, fontSize: 16, fontWeight: '800', color: '#222' },
  desc: { paddingHorizontal: 16, marginTop: 8, fontSize: 14, color: '#555', lineHeight: 21 },
  footer: { flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: '#eee', backgroundColor: '#fff' },
  cartBtn: { flex: 1, height: 48, borderRadius: 8, borderWidth: 1.5, borderColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  cartBtnText: { color: '#EE4D2D', fontWeight: '800', fontSize: 15 },
  buyBtn: { flex: 1, height: 48, borderRadius: 8, backgroundColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center' },
  buyBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  disabled: { opacity: 0.5 },
});
