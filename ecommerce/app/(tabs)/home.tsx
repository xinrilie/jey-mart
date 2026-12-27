import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { showAlert } from '@/components/AppAlert';
import { getFeaturedProducts } from '@/services/api';
import type { Product } from '@/services/types';
import ProductCard from '@/components/ProductCard';
import SearchBar from '@/components/SearchBar';
import Banner from '@/components/Banner';
import { useQuickMenu } from '@/providers/QuickMenuProvider';

export default function HomeScreen() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isQuickMenuOpen } = useQuickMenu();

  useEffect(() => {
    let alive = true;
    getFeaturedProducts(6)
      .then((data) => alive && setProducts(data))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Gagal memuat produk'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: '#EE4D2D' }]} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandText}>
            <Text style={styles.brand}>JeyMart</Text>
            <Text style={styles.tagline} numberOfLines={1}>Semua Kebutuhan, Satu Aplikasi</Text>
          </View>
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.headerIconBtn}
              onPress={() => {
                const first = products[0];
                if (first) router.push({ pathname: '/chat/[productId]', params: { productId: String(first.id) } });
                else router.push('/(tabs)/products');
              }}
              accessibilityLabel="Chat penjual"
            >
              <Ionicons name="chatbox-ellipses-outline" size={24} color="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.headerIconBtn}
              onPress={() => showAlert('Notifikasi', 'Belum ada notifikasi baru.')}
              accessibilityLabel="Notifikasi"
            >
              <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
        <SearchBar withButton={false} />
      </View>

      <FlatList
        scrollEnabled={!isQuickMenuOpen}
        data={products}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Banner />
            <Text style={styles.sectionTitle}>Produk Unggulan</Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat produk...</Text></View>
          ) : error ? (
            <View style={styles.center}><Text style={styles.error}>{error}</Text></View>
          ) : (
            <View style={styles.center}><Text style={styles.muted}>Belum ada produk unggulan.</Text></View>
          )
        }
        renderItem={({ item }) => (
          <View style={styles.cell}><ProductCard product={item} /></View>
        )}
      />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, position: 'relative', backgroundColor: '#f5f5f5' },
  header: { backgroundColor: '#EE4D2D', padding: 12, gap: 10 },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  brandText: { flex: 1, minWidth: 0, gap: 1 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerIconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  brand: { color: '#fff', fontSize: 22, fontWeight: '800' },
  tagline: { color: '#fff', fontSize: 12 },
  list: { padding: 12, gap: 12, paddingBottom: 24 },
  row: { gap: 12 },
  cell: { flex: 1 },
  headerBlock: { gap: 14, marginBottom: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#222' },
  center: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  muted: { color: '#777', fontSize: 14 },
  error: { color: '#c0392b', fontSize: 14, textAlign: 'center' },
});
