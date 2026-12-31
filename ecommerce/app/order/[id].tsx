import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { completeOrder, computeTrackingStatus, getOrderById } from '@/services/api';
import { showAlert } from '@/components/AppAlert';
import type { Order } from '@/services/types';
import { fmtRp, fmtTanggal } from '@/lib/format';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

const STEPS = [
  { key: 'diproses', label: 'Diproses', desc: 'Pesanan diterima dan sedang diproses.' },
  { key: 'dikirim', label: 'Dikirim', desc: 'Pesanan sedang dalam pengiriman.' },
  { key: 'selesai', label: 'Selesai', desc: 'Pesanan selesai / diterima.' },
] as const;

export default function OrderDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const orderId = Number(params.id);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user || !orderId) {
        setLoading(false);
        return;
      }
      try {
        const data = await getOrderById(orderId, user.id);
        if (!alive) return;
        if (!data) setError('Pesanan tidak ditemukan');
        else setOrder(data);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Gagal memuat pesanan');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [orderId, user]);

  if (!user) {
    return <EmptyState title="Masuk dulu untuk melacak pesanan" actionLabel="Masuk" actionHref="/login" />;
  }
  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat pesanan...</Text></View>;
  }
  if (error || !order) {
    return <EmptyState title="Pesanan tidak ditemukan" message={error ?? undefined} actionLabel="Ke Riwayat" actionHref="/orders" />;
  }

  const current = computeTrackingStatus(order, nowMs);
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  const onComplete = async () => {
    setCompleting(true);
    try {
      const updated = await completeOrder(order.id);
      setOrder(updated);
      await showAlert('Berhasil', 'Pesanan ditandai selesai.');
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setCompleting(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.order}>Pesanan No #{order.order_number}</Text>
        <Text style={styles.date}>{fmtTanggal(order.created_at)}</Text>
        <View style={styles.line}><Text style={styles.lineLabel}>Subtotal</Text><Text style={styles.lineValue}>{fmtRp(order.subtotal)}</Text></View>
        <View style={styles.line}><Text style={styles.lineLabel}>Ongkir</Text><Text style={styles.lineValue}>{fmtRp(order.shipping)}</Text></View>
        <View style={[styles.line, styles.grandLine]}><Text style={styles.grandLabel}>Total</Text><Text style={styles.grandValue}>{fmtRp(order.total)}</Text></View>
        <Text style={styles.pay}>
          Pembayaran: {order.payment_method === 'cod' ? 'COD (Bayar di Tempat)' : 'Transfer Manual (Mock)'}
        </Text>
      </View>

      {order.address_snapshot ? (
        <View style={styles.card}>
          <Text style={styles.section}>Alamat Pengiriman</Text>
          <Text style={styles.addrTitle}>{order.address_snapshot.label} • {order.address_snapshot.recipient}</Text>
          <Text style={styles.addrBody}>{order.address_snapshot.phone}</Text>
          <Text style={styles.addrBody}>{order.address_snapshot.street}, {order.address_snapshot.city} {order.address_snapshot.postal}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.section}>Lacak Pesanan</Text>
        <View style={styles.timeline}>
          {STEPS.map((step, idx) => {
            const done = idx <= currentIndex;
            const isLast = idx === STEPS.length - 1;
            return (
              <View key={step.key} style={styles.stepRow}>
                <View style={styles.stepLeft}>
                  <View style={[styles.dot, done && styles.dotOn]} />
                  {!isLast ? <View style={[styles.connector, idx < currentIndex && styles.connectorOn]} /> : null}
                </View>
                <View style={styles.stepText}>
                  <Text style={[styles.stepLabel, done && styles.stepLabelOn]}>{step.label}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {current !== 'selesai' ? (
        <Pressable style={[styles.doneBtn, completing && styles.disabled]} onPress={onComplete} disabled={completing}>
          {completing ? <ActivityIndicator color="#fff" /> : <Text style={styles.doneBtnText}>Pesanan Diterima</Text>}
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 14, gap: 12, paddingBottom: 28 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#fff' },
  muted: { color: '#777', fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#eee', gap: 8 },
  order: { fontSize: 16, fontWeight: '800', color: '#222' },
  date: { fontSize: 13, color: '#888' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontSize: 14, color: '#555' },
  lineValue: { fontSize: 14, fontWeight: '600', color: '#222' },
  grandLine: { borderTopWidth: 1, borderTopColor: '#f0f0f0', paddingTop: 10 },
  grandLabel: { fontSize: 15, fontWeight: '800', color: '#222' },
  grandValue: { fontSize: 17, fontWeight: '800', color: '#EE4D2D' },
  pay: { fontSize: 13, color: '#777' },
  section: { fontSize: 16, fontWeight: '800', color: '#222', marginBottom: 4 },
  timeline: { gap: 0 },
  stepRow: { flexDirection: 'row', gap: 12, minHeight: 64 },
  stepLeft: { alignItems: 'center', width: 20 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#ccc', backgroundColor: '#fff', marginTop: 2 },
  dotOn: { borderColor: '#EE4D2D', backgroundColor: '#EE4D2D' },
  connector: { width: 2, flex: 1, backgroundColor: '#e0e0e0', marginVertical: 2 },
  connectorOn: { backgroundColor: '#EE4D2D' },
  stepText: { flex: 1, gap: 2, paddingBottom: 12 },
  stepLabel: { fontSize: 15, fontWeight: '700', color: '#999' },
  stepLabelOn: { color: '#222' },
  stepDesc: { fontSize: 13, color: '#888' },
  addrTitle: { fontSize: 14, fontWeight: '700', color: '#222' },
  addrBody: { fontSize: 13, color: '#666' },
  doneBtn: { height: 48, backgroundColor: '#1e7d32', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  doneBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.6 },
});
