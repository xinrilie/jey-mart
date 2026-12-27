import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getFavorites } from '@/services/api';
import type { Product } from '@/services/types';
import ProductCard from '@/components/ProductCard';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';
import { useQuickMenu } from '@/providers/QuickMenuProvider';

// Saved favorites list. Purpose: heart toggles on Detail must land somewhere
// reachable (R-26); previously favorites were stored but unbrowseable.
export default function FavoritesScreen() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isQuickMenuOpen } = useQuickMenu();

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setLoading(false);
        return;
      }
      let alive = true;
      setLoading(true);
      getFavorites(user.id)
        .then((data) => alive && setProducts(data))
        .catch((e) => alive && setError(e instanceof Error ? e.message : 'Gagal memuat favorit'))
        .finally(() => alive && setLoading(false));
      return () => {
        alive = false;
      };
    }, [user]),
  );

  if (!user) {
    return <EmptyState title="Masuk dulu untuk melihat favorit" message="Favorit tersimpan per akun. Masuk untuk melihat daftarnya." actionLabel="Masuk" actionHref="/login" />;
  }

  return (
    <View style={styles.screen}>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat favorit...</Text></View>
      ) : error ? (
        <EmptyState title="Gagal memuat favorit" message={error} />
      ) : products.length === 0 ? (
        <EmptyState title="Belum ada favorit" message="Ketuk ikon hati di halaman produk untuk menyimpan di sini." actionLabel="Lihat Produk" actionHref="/(tabs)/products" />
      ) : (
        <FlatList
          scrollEnabled={!isQuickMenuOpen}
          data={products}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          ListHeaderComponent={<Text style={styles.count}>{products.length} produk disimpan</Text>}
          renderItem={({ item }) => (
            <View style={styles.cell}><ProductCard product={item} /></View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  list: { padding: 12, gap: 12, paddingBottom: 24 },
  row: { gap: 12 },
  cell: { flex: 1 },
  count: { fontSize: 13, color: '#777', marginBottom: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { color: '#777', fontSize: 14 },
});
