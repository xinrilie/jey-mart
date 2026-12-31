import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { computeTrackingStatus, getOrders } from '@/services/api';
import type { Order } from '@/services/types';
import { fmtRp, fmtTanggal } from '@/lib/format';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

const STATUS_LABEL: Record<string, string> = {
  diproses: 'Diproses',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
};

export default function OrdersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setOrders(await getOrders(user.id));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat riwayat');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) {
    return <EmptyState title="Masuk dulu untuk melihat riwayat" actionLabel="Masuk" actionHref="/login" />;
  }

  return (
    <View style={styles.screen}>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat riwayat...</Text></View>
      ) : error ? (
        <EmptyState title="Gagal memuat riwayat" message={error} />
      ) : orders.length === 0 ? (
        <EmptyState title="Belum ada pesanan" message="Pesanan yang dibuat akan muncul di sini." actionLabel="Lihat Produk" actionHref="/(tabs)/products" />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const status = computeTrackingStatus(item, nowMs);
            return (
              <Pressable style={styles.card} onPress={() => router.push({ pathname: '/order/[id]', params: { id: String(item.id) } })}>
                <Text style={styles.order}>Pesanan No #{item.order_number}</Text>
                <Text style={styles.date}>{fmtTanggal(item.created_at)}</Text>
                <View style={styles.row}>
                  <Text style={styles.status}>{STATUS_LABEL[status]}</Text>
                  <Text style={styles.total}>{fmtRp(item.total)}</Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { color: '#777', fontSize: 14 },
  list: { padding: 14, gap: 10, paddingBottom: 24 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#eee', gap: 4 },
  order: { fontSize: 15, fontWeight: '800', color: '#222' },
  date: { fontSize: 13, color: '#888' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  status: { fontSize: 13, fontWeight: '700', color: '#EE4D2D', backgroundColor: '#fff1ec', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  total: { fontSize: 15, fontWeight: '800', color: '#222' },
});
