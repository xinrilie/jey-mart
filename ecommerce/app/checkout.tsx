import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { createAddress, createOrder, getAddresses, getCart, SHIPPING_FLAT } from '@/services/api';
import type { Address } from '@/services/types';
import { fmtRp } from '@/lib/format';
import { showAlert } from '@/components/AppAlert';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

type Payment = 'cod' | 'manual_transfer';
const EMPTY_FORM = { label: 'Rumah', recipient: '', phone: '', street: '', city: '', postal: '' };

export default function CheckoutScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [payment, setPayment] = useState<Payment>('cod');
  const [subtotal, setSubtotal] = useState(0);
  const [itemCount, setItemCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [addrList, cart] = await Promise.all([getAddresses(user.id), getCart(user.id)]);
      setAddresses(addrList);
      setSelectedId(addrList.find((a) => a.is_default === 1)?.id ?? addrList[0]?.id ?? null);
      setSubtotal(cart.subtotal);
      setItemCount(cart.items.reduce((s, i) => s + i.qty, 0));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat checkout');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) {
    return <EmptyState title="Masuk dulu untuk checkout" actionLabel="Masuk" actionHref="/login" />;
  }

  const addInlineAddress = async (): Promise<number | null> => {
    if (!form.recipient.trim() || !form.phone.trim() || !form.street.trim() || !form.city.trim() || !form.postal.trim()) {
      await showAlert('Gagal', 'Lengkapi alamat baru terlebih dahulu');
      return null;
    }
    const created = await createAddress(user.id, { ...form, is_default: addresses.length === 0 ? 1 : 0 });
    setAddresses((prev) => [created, ...prev]);
    setSelectedId(created.id);
    return created.id;
  };

  const submit = async () => {
    if (itemCount === 0) {
      await showAlert('Keranjang kosong', 'Tambahkan produk terlebih dahulu');
      return;
    }
    setBusy(true);
    try {
      let addressId = selectedId;
      if (!addressId) {
        addressId = await addInlineAddress();
        if (!addressId) return;
      }
      const order = await createOrder(user.id, { addressId, paymentMethod: payment });
      router.replace({ pathname: '/order-success', params: { orderId: String(order.id), orderNumber: order.order_number } });
    } catch (e) {
      await showAlert('Gagal membuat pesanan', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setBusy(false);
    }
  };

  const total = subtotal + SHIPPING_FLAT;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat checkout...</Text></View>
      ) : error ? (
        <EmptyState title="Gagal memuat checkout" message={error} actionLabel="Ke Keranjang" actionHref="/(tabs)/cart" />
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.section}>Alamat Pengiriman</Text>
            {addresses.length === 0 ? (
              <View style={styles.inlineForm}>
                <Text style={styles.muted}>Belum ada alamat. Tambah alamat baru:</Text>
                <TextInput style={styles.input} value={form.label} onChangeText={(v) => setForm({ ...form, label: v })} placeholder="Label" />
                <TextInput style={styles.input} value={form.recipient} onChangeText={(v) => setForm({ ...form, recipient: v })} placeholder="Penerima" />
                <TextInput style={styles.input} value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="Telepon" />
                <TextInput style={styles.input} value={form.street} onChangeText={(v) => setForm({ ...form, street: v })} placeholder="Jalan & Nomor" />
                <TextInput style={styles.input} value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} placeholder="Kota" />
                <TextInput style={styles.input} value={form.postal} onChangeText={(v) => setForm({ ...form, postal: v })} placeholder="Kode Pos" keyboardType="numeric" />
              </View>
            ) : (
              addresses.map((a) => (
                <Pressable key={a.id} style={[styles.addrRow, selectedId === a.id && styles.addrSelected]} onPress={() => setSelectedId(a.id)}>
                  <View style={[styles.radio, selectedId === a.id && styles.radioOn]} />
                  <View style={styles.addrText}>
                    <Text style={styles.addrLabel}>{a.label}{a.is_default ? ' • Utama' : ''}</Text>
                    <Text style={styles.addrDetail}>{a.recipient} • {a.phone}</Text>
                    <Text style={styles.addrDetail}>{a.street}, {a.city} {a.postal}</Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Metode Pembayaran</Text>
            <Pressable style={[styles.payRow, payment === 'cod' && styles.paySelected]} onPress={() => setPayment('cod')}>
              <View style={[styles.radio, payment === 'cod' && styles.radioOn]} />
              <View>
                <Text style={styles.payLabel}>COD (Bayar di Tempat)</Text>
                <Text style={styles.paySub}>Mock — bayar tunai saat pesanan diterima.</Text>
              </View>
            </Pressable>
            <Pressable style={[styles.payRow, payment === 'manual_transfer' && styles.paySelected]} onPress={() => setPayment('manual_transfer')}>
              <View style={[styles.radio, payment === 'manual_transfer' && styles.radioOn]} />
              <View>
                <Text style={styles.payLabel}>Transfer Manual (Mock)</Text>
                <Text style={styles.paySub}>Mock — tidak ada pembayaran nyata di demo ini.</Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Ringkasan</Text>
            <View style={styles.line}><Text style={styles.lineLabel}>Subtotal ({itemCount} item)</Text><Text style={styles.lineValue}>{fmtRp(subtotal)}</Text></View>
            <View style={styles.line}><Text style={styles.lineLabel}>Ongkir</Text><Text style={styles.lineValue}>{fmtRp(SHIPPING_FLAT)}</Text></View>
            <View style={[styles.line, styles.grandLine]}><Text style={styles.grandLabel}>Total</Text><Text style={styles.grandValue}>{fmtRp(total)}</Text></View>
          </View>

          <Pressable style={[styles.btn, (busy || itemCount === 0) && styles.disabled]} onPress={submit} disabled={busy || itemCount === 0}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Buat Pesanan</Text>}
          </Pressable>
          {itemCount === 0 ? <Text style={styles.muted}>Keranjang kosong — kembali ke keranjang untuk menambah produk.</Text> : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 14, gap: 12, paddingBottom: 28 },
  center: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#777', fontSize: 14 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#eee', gap: 10 },
  section: { fontSize: 16, fontWeight: '800', color: '#222' },
  inlineForm: { gap: 8 },
  input: { height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: '#222' },
  addrRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderWidth: 1, borderColor: '#eee', borderRadius: 10, padding: 12 },
  addrSelected: { borderColor: '#EE4D2D', backgroundColor: '#fff7f4' },
  addrText: { flex: 1, gap: 2 },
  addrLabel: { fontSize: 14, fontWeight: '800', color: '#222' },
  addrDetail: { fontSize: 13, color: '#666' },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#bbb', marginTop: 2 },
  radioOn: { borderColor: '#EE4D2D', backgroundColor: '#EE4D2D' },
  payRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderWidth: 1, borderColor: '#eee', borderRadius: 10, padding: 12 },
  paySelected: { borderColor: '#EE4D2D', backgroundColor: '#fff7f4' },
  payLabel: { fontSize: 14, fontWeight: '800', color: '#222' },
  paySub: { fontSize: 12, color: '#888' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  lineLabel: { fontSize: 14, color: '#555' },
  lineValue: { fontSize: 14, fontWeight: '600', color: '#222' },
  grandLine: { borderTopWidth: 1, borderTopColor: '#f0f0f0', paddingTop: 10, marginTop: 2 },
  grandLabel: { fontSize: 15, fontWeight: '800', color: '#222' },
  grandValue: { fontSize: 17, fontWeight: '800', color: '#EE4D2D' },
  btn: { height: 50, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.5 },
});
