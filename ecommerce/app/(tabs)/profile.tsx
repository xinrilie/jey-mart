import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { updateProfile } from '@/services/api';
import { showAlert } from '@/components/AppAlert';
import EmptyState from '@/components/EmptyState';
import { useAuth } from '@/providers/AuthProvider';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refresh } = useAuth();
  const [draft, setDraft] = useState<{ userId: number; value: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const name = user && draft?.userId === user.id ? draft.value : user?.name ?? '';
  const setName = (value: string) => setDraft(user ? { userId: user.id, value } : null);

  if (!user) {
    return (
      <SafeAreaView style={styles.safeLoggedOut} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <EmptyState title="Masuk dulu untuk melihat profil" message="Profil hanya untuk pengguna yang sudah masuk." actionLabel="Masuk" actionHref="/login" />
      </SafeAreaView>
    );
  }

  const displayName = user.name;

  const save = async () => {
    const next = name.trim();
    if (!next) {
      await showAlert('Gagal', 'Nama tidak boleh kosong');
      return;
    }
    setBusy(true);
    try {
      const updated = await updateProfile(user.id, { name: next });
      if (updated) setDraft({ userId: user.id, value: updated.name });
      await refresh();
      await showAlert('Berhasil', 'Data akun diperbarui');
    } catch (e) {
      await showAlert('Gagal', e instanceof Error ? e.message : 'Coba lagi');
    } finally {
      setBusy(false);
    }
  };

  const onLogout = async () => {
    await logout();
    router.replace('/(tabs)/home');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: '#FFFFFF' }]} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text></View>
        <View>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{user.email}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Data Akun</Text>
        <Text style={styles.label}>Nama</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nama" />
        <Pressable style={[styles.btn, busy && styles.disabled]} onPress={save} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Simpan</Text>}
        </Pressable>
      </View>

      <View style={styles.card}>
        <Pressable style={styles.menuRow} onPress={() => router.push('/addresses')}>
          <Text style={styles.menuText}>Alamat</Text>
          <Text style={styles.menuArrow}>{'>'}</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable style={styles.menuRow} onPress={() => router.push('/favorites')}>
          <Text style={styles.menuText}>Favorit Saya</Text>
          <Text style={styles.menuArrow}>{'>'}</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable style={styles.menuRow} onPress={() => router.push('/orders')}>
          <Text style={styles.menuText}>Riwayat Pesanan</Text>
          <Text style={styles.menuArrow}>{'>'}</Text>
        </Pressable>
      </View>

      <Pressable style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutText}>Keluar</Text>
      </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeLoggedOut: { flex: 1, backgroundColor: '#FFFFFF' },
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 14, gap: 12, paddingBottom: 28 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#eee', gap: 8 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  name: { fontSize: 18, fontWeight: '800', color: '#222' },
  email: { fontSize: 14, color: '#777' },
  section: { fontSize: 16, fontWeight: '800', color: '#222' },
  label: { fontSize: 13, fontWeight: '700', color: '#555' },
  input: { height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: '#222' },
  btn: { height: 44, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  disabled: { opacity: 0.6 },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13 },
  menuText: { fontSize: 15, fontWeight: '600', color: '#222' },
  menuArrow: { fontSize: 18, color: '#bbb', fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#f0f0f0' },
  logoutBtn: { height: 48, borderRadius: 8, borderWidth: 1.5, borderColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  logoutText: { color: '#EE4D2D', fontWeight: '800', fontSize: 15 },
});
