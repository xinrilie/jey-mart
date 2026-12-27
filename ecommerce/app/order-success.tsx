import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getOrderById, getOrderItems } from '@/services/api';
import type { Order, OrderItem } from '@/services/types';
import { fmtRp } from '@/lib/format';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

export default function OrderSuccessScreen() {
  const params = useLocalSearchParams<{ orderId?: string; orderNumber?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const orderId = Number(params.orderId);
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user || !orderId) {
        setLoading(false);
        return;
      }
      try {
        const [data, orderItems] = await Promise.all([
          getOrderById(orderId, user.id),
          getOrderItems(orderId, user.id),
        ]);
        if (!alive) return;
        if (!data) setError('Pesanan tidak ditemukan');
        else {
          setOrder(data);
          setItems(orderItems);
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Gagal memuat pesanan');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [orderId, user]);

  if (!user) {
    return <EmptyState title="Masuk dulu" actionLabel="Masuk" actionHref="/login" />;
  }
  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat pesanan...</Text></View>;
  }
  if (error || !order) {
    return <EmptyState title="Pesanan tidak ditemukan" message={error ?? undefined} actionLabel="Ke Beranda" actionHref="/(tabs)/home" />;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.success}>Pesanan berhasil</Text>
        <Text style={styles.orderNumber}>Nomor Order #{order.order_number}</Text>
        {items.map((item) => (
          <View key={`${item.order_id}-${item.product_id}`} style={styles.itemRow}>
            <Text style={styles.itemName}>{item.name_snapshot} ×{item.qty}</Text>
            <Text style={styles.itemSubtotal}>{fmtRp(item.unit_price * item.qty)}</Text>
          </View>
        ))}
        <View style={styles.line}><Text style={styles.lineLabel}>Subtotal</Text><Text style={styles.lineValue}>{fmtRp(order.subtotal)}</Text></View>
        <View style={styles.line}><Text style={styles.lineLabel}>Ongkir</Text><Text style={styles.lineValue}>{fmtRp(order.shipping)}</Text></View>
        <View style={[styles.line, styles.grandLine]}><Text style={styles.grandLabel}>Total</Text><Text style={styles.grandValue}>{fmtRp(order.total)}</Text></View>
      </View>

      <Pressable style={styles.btn} onPress={() => router.push({ pathname: '/order/[id]', params: { id: String(order.id) } })}>
        <Text style={styles.btnText}>Lacak Pesanan</Text>
      </Pressable>
      <Pressable style={styles.secondaryBtn} onPress={() => router.replace('/(tabs)/home')}>
        <Text style={styles.secondaryText}>OK</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 16, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#fff' },
  muted: { color: '#777', fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 18, borderWidth: 1, borderColor: '#eee', gap: 10 },
  success: { fontSize: 22, fontWeight: '800', color: '#1e7d32' },
  orderNumber: { fontSize: 16, fontWeight: '700', color: '#222' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontSize: 14, color: '#555' },
  lineValue: { fontSize: 14, fontWeight: '600', color: '#222' },
  grandLine: { borderTopWidth: 1, borderTopColor: '#f0f0f0', paddingTop: 10 },
  grandLabel: { fontSize: 15, fontWeight: '800', color: '#222' },
  grandValue: { fontSize: 17, fontWeight: '800', color: '#EE4D2D' },
  note: { fontSize: 13, color: '#888' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  itemName: { fontSize: 14, color: '#222', flex: 1 },
  itemSubtotal: { fontSize: 14, fontWeight: '600', color: '#222' },
  btn: { height: 50, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondaryBtn: { height: 48, borderRadius: 8, borderWidth: 1.5, borderColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  secondaryText: { color: '#EE4D2D', fontSize: 15, fontWeight: '800' },
});
