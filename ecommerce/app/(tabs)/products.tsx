import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { getCategories, getProducts } from '@/services/api';
import type { Category, Product, ProductFilter } from '@/services/types';
import ProductCard from '@/components/ProductCard';
import EmptyState from '@/components/EmptyState';
import { useQuickMenu } from '@/providers/QuickMenuProvider';

type SortKey = NonNullable<ProductFilter['sort']>;
const SORTS: { key: SortKey | ''; label: string }[] = [
  { key: '', label: 'Semua Urutan' },
  { key: 'name', label: 'Nama A-Z' },
  { key: 'price_asc', label: 'Harga Termurah' },
  { key: 'price_desc', label: 'Harga Termahal' },
  { key: 'rating', label: 'Rating Tertinggi' },
  { key: 'terjual', label: 'Terlaris' },
];
const SORT_SHORT: Record<SortKey | '', string> = {
  '': 'Terbaru',
  name: 'Nama A-Z',
  price_asc: 'Harga Termurah',
  price_desc: 'Harga Termahal',
  rating: 'Rating Tertinggi',
  terjual: 'Terlaris',
};

export default function ProductsScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
  const [debouncedQuery, setDebouncedQuery] = useState(params.q ?? '');
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [sort, setSort] = useState<SortKey | ''>('');
  const [sheet, setSheet] = useState<null | 'category' | 'sort'>(null);
  const [result, setResult] = useState<{ key: string; products: Product[]; error: string | null } | null>(null);
  const { isQuickMenuOpen } = useQuickMenu();

  const [prevParamQ, setPrevParamQ] = useState(params.q);
  if (params.q !== prevParamQ) {
    setPrevParamQ(params.q);
    if (params.q !== undefined) {
      setQuery(params.q);
      setDebouncedQuery(params.q);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    getCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  const filter = useMemo<ProductFilter>(() => ({
    search: debouncedQuery || undefined,
    categoryId: categoryId ?? undefined,
    sort: sort || undefined,
  }), [debouncedQuery, categoryId, sort]);

  const filterKey = JSON.stringify(filter);
  useEffect(() => {
    let alive = true;
    getProducts(filter)
      .then((data) => {
        if (alive) setResult({ key: filterKey, products: data, error: null });
      })
      .catch((e) => {
        if (alive) setResult({ key: filterKey, products: [], error: e instanceof Error ? e.message : 'Gagal memuat produk' });
      });
    return () => { alive = false; };
  }, [filter, filterKey]);

  const loading = result?.key !== filterKey;
  const error = loading ? null : result?.error ?? null;
  const products = loading ? [] : result?.products ?? [];

  const categoryLabel = categoryId === null ? 'Semua' : (categories.find((c) => c.id === categoryId)?.name ?? 'Semua');
  const sortLabel = SORT_SHORT[sort] ?? 'Semua Urutan';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View style={styles.screen}>
      <View style={styles.top}>
        <Text style={styles.pageTitle}>Produk</Text>
        <Text style={styles.pageSubtitle}>Cari dan saring produk JeyMart</Text>
        <View style={styles.field}>
          <Ionicons name="search" size={18} color="#EE4D2D" />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="Cari produk..."
            placeholderTextColor="#999"
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable style={styles.clear} onPress={() => setQuery('')} accessibilityLabel="Hapus pencarian">
              <Text style={styles.clearText}>×</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.filterRow}>
          <Pressable style={styles.pill} onPress={() => setSheet('category')} accessibilityLabel="Pilih kategori">
            <Text style={styles.pillText} numberOfLines={1}>{categoryLabel}</Text>
            <Ionicons name="chevron-down" size={16} color="#EE4D2D" />
          </Pressable>
          <Pressable style={styles.pill} onPress={() => setSheet('sort')} accessibilityLabel="Pilih urutan">
            <Text style={styles.pillText} numberOfLines={1}>{sortLabel}</Text>
            <Ionicons name="chevron-down" size={16} color="#EE4D2D" />
          </Pressable>
        </View>
        {!loading && !error ? <Text style={styles.resultCount}>{products.length} produk ditemukan</Text> : null}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat produk...</Text></View>
      ) : error ? (
        <EmptyState title="Gagal memuat produk" message={error} />
      ) : products.length === 0 ? (
        <EmptyState title="Tidak ada produk" message="Coba ubah kata kunci atau filter kategori." />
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

      <Modal visible={sheet !== null} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={styles.modalWrap}>
          <Pressable style={styles.backdrop} onPress={() => setSheet(null)} accessibilityLabel="Tutup" />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{sheet === 'category' ? 'Pilih Kategori' : 'Pilih Urutan'}</Text>
            {sheet === 'category'
              ? [{ id: null as number | null, label: 'Semua' }, ...categories.map((c) => ({ id: c.id as number | null, label: c.name }))].map((opt) => {
                  const selected = categoryId === opt.id;
                  return (
                    <Pressable key={opt.label} style={styles.optionRow} accessibilityRole="button" accessibilityLabel={opt.label} onPress={() => { setCategoryId(opt.id); setSheet(null); }}>
                      <Text style={selected ? styles.optionTextActive : styles.optionText}>{opt.label}</Text>
                      {selected ? <Ionicons name="checkmark" size={20} color="#EE4D2D" /> : null}
                    </Pressable>
                  );
                })
              : SORTS.map((s) => {
                  const selected = sort === s.key;
                  return (
                    <Pressable key={s.label} style={styles.optionRow} accessibilityRole="button" accessibilityLabel={s.label} onPress={() => { setSort(s.key); setSheet(null); }}>
                      <Text style={selected ? styles.optionTextActive : styles.optionText}>{s.label}</Text>
                      {selected ? <Ionicons name="checkmark" size={20} color="#EE4D2D" /> : null}
                    </Pressable>
                  );
                })}
          </View>
        </View>
      </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, position: 'relative', backgroundColor: '#f5f5f5' },
  top: { backgroundColor: '#fff', padding: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: '#eee' },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#000' },
  pageSubtitle: { fontSize: 13, color: '#777' },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingLeft: 12, backgroundColor: '#fafafa' },
  input: { flex: 1, height: 42, paddingHorizontal: 8, fontSize: 15, color: '#222' },
  clear: { width: 40, height: 42, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 20, color: '#999', fontWeight: '700' },
  resultCount: { fontSize: 12, color: '#777' },
  filterRow: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, borderWidth: 1, borderColor: '#ddd', borderRadius: 999, paddingHorizontal: 14, minHeight: 40, backgroundColor: '#fff' },
  pillText: { fontSize: 13, fontWeight: '600', color: '#222', flexShrink: 1 },
  modalWrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, paddingBottom: 28, gap: 4 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#222', marginBottom: 8 },
  optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 8 },
  optionText: { fontSize: 15, fontWeight: '600', color: '#222' },
  optionTextActive: { fontSize: 15, fontWeight: '800', color: '#EE4D2D' },
  list: { padding: 12, gap: 12, paddingBottom: 24 },
  row: { gap: 12, justifyContent: 'space-between' },
  cell: { width: '48%', flexShrink: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { color: '#777', fontSize: 14 },
});
