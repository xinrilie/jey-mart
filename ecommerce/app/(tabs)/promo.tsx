import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { getProducts } from '@/services/api';
import type { Product } from '@/services/types';
import ProductCard from '@/components/ProductCard';
import EmptyState from '@/components/EmptyState';
import { useQuickMenu } from '@/providers/QuickMenuProvider';

export default function PromoScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isQuickMenuOpen } = useQuickMenu();

  useEffect(() => {
    let alive = true;
    getProducts()
      .then((data) => alive && setProducts(data.filter((p) => p.compare_at_price != null && p.compare_at_price > p.price)))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Gagal memuat promo'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View style={styles.screen}>
      <View style={styles.top}>
        <Text style={styles.title}>Promo</Text>
        <Text style={styles.subtitle}>Produk dengan harga coret</Text>
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" accessibilityLabel="Memuat promo" /><Text style={styles.muted}>Memuat promo...</Text></View>
      ) : error ? (
        <EmptyState title="Gagal memuat promo" message={error} />
      ) : products.length === 0 ? (
        <EmptyState title="Belum ada promo" message="Produk dengan harga promo akan tampil di sini." />
      ) : (
        <FlatList
          scrollEnabled={!isQuickMenuOpen}
          data={products}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.cell}><ProductCard product={item} /></View>
          )}
        />
      )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, position: 'relative', backgroundColor: '#f5f5f5' },
  top: { backgroundColor: '#fff', padding: 16, paddingTop: 24, gap: 4, borderBottomWidth: 1, borderBottomColor: '#eee' },
  title: { fontSize: 20, fontWeight: '800', color: '#222' },
  subtitle: { fontSize: 13, color: '#777' },
  list: { padding: 12, gap: 12, paddingBottom: 24 },
  row: { gap: 12 },
  cell: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { color: '#777', fontSize: 14 },
});
