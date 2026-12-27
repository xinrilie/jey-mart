import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi');
      return;
    }
    setBusy(true);
    try {
      await login(email, password);
      router.replace('/(tabs)/home');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal masuk');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Masuk</Text>
        <Text style={styles.sub}>Demo: jey@demo / demo123</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" />

        <Text style={styles.label}>Password</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Kata sandi" secureTextEntry onSubmitEditing={submit} />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={[styles.btn, busy && styles.btnDisabled]} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Masuk</Text>}
        </Pressable>

        <Link href="/forgot-password" asChild>
          <Pressable><Text style={styles.link}>Lupa Password</Text></Pressable>
        </Link>
        <Link href="/register" asChild>
          <Pressable><Text style={styles.link}>Daftar Akun</Text></Pressable>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, gap: 10, paddingTop: 32 },
  title: { fontSize: 26, fontWeight: '800', color: '#222' },
  sub: { fontSize: 13, color: '#888', marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#333', marginTop: 6 },
  input: { height: 48, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: '#222' },
  error: { color: '#c0392b', fontSize: 14 },
  btn: { marginTop: 14, height: 50, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  link: { color: '#EE4D2D', fontSize: 15, fontWeight: '600', marginTop: 10, textAlign: 'center' },
});
