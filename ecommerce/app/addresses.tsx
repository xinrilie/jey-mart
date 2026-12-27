import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { createAddress, deleteAddress, getAddresses, setDefaultAddress, updateAddress } from '@/services/api';
import { showAlert, showConfirm } from '@/components/AppAlert';
import type { Address } from '@/services/types';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

type Form = Omit<Address, 'id' | 'user_id'>;
const EMPTY: Form = { label: '', recipient: '', phone: '', street: '', city: '', postal: '', is_default: 0 };

export default function AddressesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setAddresses([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setAddresses(await getAddresses(user.id));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat alamat');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) {
    return <EmptyState title="Masuk dulu untuk mengelola alamat" actionLabel="Masuk" actionHref="/login" />;
  }

  const setField = (key: keyof Form, value: string | number) => setForm((f) => ({ ...f, [key]: value }));

  const resetForm = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (a: Address) => {
    setEditingId(a.id);
    setForm({ label: a.label, recipient: a.recipient, phone: a.phone, street: a.street, city: a.city, postal: a.postal, is_default: a.is_default });
  };

  const save = async () => {
    if (!user) return;
    if (!form.label.trim() || !form.recipient.trim() || !form.phone.trim() || !form.street.trim() || !form.city.trim() || !form.postal.trim()) {
      await showAlert('Gagal', 'Semua field alamat wajib diisi');
      return;
    }
    setBusy(true);
    try {
      if (editingId) {
        await updateAddress(user.id, editingId, form as Partial<Address>);
      } else {
        await createAddress(user.id, form);
      }
      resetForm();
      await load();
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (a: Address) => {
    const confirmed = await showConfirm('Hapus alamat', `Hapus alamat ${a.label}?`, 'Hapus', 'Batal');
    if (!confirmed) return;
    setBusy(true);
    try {
      await deleteAddress(user.id, a.id);
      if (editingId === a.id) resetForm();
      await load();
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setBusy(false);
    }
  };

  const onSetDefault = async (a: Address) => {
    setBusy(true);
    try {
      await setDefaultAddress(user.id, a.id);
      await load();
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Memuat alamat...</Text></View>
      ) : error ? (
        <EmptyState title="Gagal memuat alamat" message={error} />
      ) : (
        <>
          {addresses.length === 0 ? (
            <Text style={styles.muted}>Belum ada alamat. Tambah alamat pertama di bawah.</Text>
          ) : (
            addresses.map((a) => (
              <View key={a.id} style={styles.card}>
                <Text style={styles.addrLabel}>{a.label}{a.is_default ? '  •  Utama' : ''}</Text>
                <Text style={styles.addrText}>{a.recipient} • {a.phone}</Text>
                <Text style={styles.addrText}>{a.street}, {a.city} {a.postal}</Text>
                <View style={styles.row}>
                  {!a.is_default ? (
                    <Pressable style={styles.smallBtn} onPress={() => onSetDefault(a)} disabled={busy}>
                      <Text style={styles.smallBtnText}>Jadikan Utama</Text>
                    </Pressable>
                  ) : null}
                  <Pressable style={styles.smallBtn} onPress={() => startEdit(a)}>
                    <Text style={styles.smallBtnText}>Ubah</Text>
                  </Pressable>
                  <Pressable style={[styles.smallBtn, styles.dangerBtn]} onPress={() => onDelete(a)}>
                    <Text style={styles.dangerText}>Hapus</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}

          <View style={styles.formCard}>
            <Text style={styles.formTitle}>{editingId ? 'Ubah Alamat' : 'Tambah Alamat'}</Text>
            {([
              ['label', 'Label (Rumah/Kantor)'],
              ['recipient', 'Penerima'],
              ['phone', 'Telepon'],
              ['street', 'Jalan & Nomor'],
              ['city', 'Kota'],
              ['postal', 'Kode Pos'],
            ] as [keyof Form, string][]).map(([key, label]) => (
              <View key={key} style={styles.field}>
                <Text style={styles.label}>{label}</Text>
                <TextInput style={styles.input} value={String(form[key] ?? '')} onChangeText={(v) => setField(key, v)} placeholder={label} />
              </View>
            ))}
            <Pressable style={styles.checkRow} onPress={() => setForm((f) => ({ ...f, is_default: f.is_default ? 0 : 1 }))}>
              <View style={[styles.checkbox, form.is_default === 1 && styles.checkboxOn]} />
              <Text style={styles.checkLabel}>Jadikan alamat utama</Text>
            </Pressable>
            <Pressable style={[styles.btn, busy && styles.disabled]} onPress={save} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Simpan Alamat</Text>}
            </Pressable>
            {editingId ? (
              <Pressable style={styles.cancelBtn} onPress={resetForm}>
                <Text style={styles.cancelText}>Batal Ubah</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.backBtn} onPress={() => router.back()}>
              <Text style={styles.backText}>Kembali</Text>
            </Pressable>
          </View>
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
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#eee', gap: 4 },
  addrLabel: { fontSize: 15, fontWeight: '800', color: '#222' },
  addrText: { fontSize: 13, color: '#666' },
  row: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  smallBtn: { borderWidth: 1, borderColor: '#EE4D2D', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  smallBtnText: { color: '#EE4D2D', fontWeight: '700', fontSize: 13 },
  dangerBtn: { borderColor: '#e5b4ab' },
  dangerText: { color: '#c0392b', fontWeight: '700', fontSize: 13 },
  formCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#eee', gap: 10 },
  formTitle: { fontSize: 16, fontWeight: '800', color: '#222' },
  field: { gap: 4 },
  label: { fontSize: 13, fontWeight: '700', color: '#555' },
  input: { height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: '#222' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: '#ccc', backgroundColor: '#fff' },
  checkboxOn: { backgroundColor: '#EE4D2D', borderColor: '#EE4D2D' },
  checkLabel: { fontSize: 14, color: '#333' },
  btn: { height: 46, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  disabled: { opacity: 0.6 },
  cancelBtn: { alignItems: 'center', paddingVertical: 8 },
  cancelText: { color: '#777', fontSize: 14, fontWeight: '600' },
  backBtn: { alignItems: 'center', paddingVertical: 4 },
  backText: { color: '#EE4D2D', fontSize: 14, fontWeight: '700' },
});
