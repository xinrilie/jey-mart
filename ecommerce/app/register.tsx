import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { registerUser } from '@/services/api';
import { useAuth } from '@/providers/AuthProvider';

export default function RegisterScreen() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState('Nama hewan peliharaan pertama?');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!name.trim() || !email.trim() || !password || !securityQuestion.trim() || !securityAnswer.trim()) {
      setError('Semua field wajib diisi');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter');
      return;
    }
    setBusy(true);
    try {
      await registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
        securityQuestion: securityQuestion.trim(),
        securityAnswer: securityAnswer.trim(),
      });
      await refresh();
      router.replace('/(tabs)/home');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mendaftar');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Daftar Akun</Text>
        <Text style={styles.sub}>Buat akun baru untuk mulai belanja.</Text>

        <Text style={styles.label}>Nama</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nama lengkap" />

        <Text style={styles.label}>Email</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" />

        <Text style={styles.label}>Password</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Minimal 6 karakter" secureTextEntry />

        <Text style={styles.label}>Pertanyaan Keamanan (untuk reset password)</Text>
        <TextInput style={styles.input} value={securityQuestion} onChangeText={setSecurityQuestion} placeholder="Contoh: Nama hewan peliharaan pertama?" />

        <Text style={styles.label}>Jawaban Keamanan</Text>
        <TextInput style={styles.input} value={securityAnswer} onChangeText={setSecurityAnswer} placeholder="Jawaban rahasia" onSubmitEditing={submit} />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={[styles.btn, busy && styles.btnDisabled]} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Daftar</Text>}
        </Pressable>

        <Link href="/login" asChild>
          <Pressable><Text style={styles.link}>Sudah punya akun? Masuk</Text></Pressable>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, gap: 10, paddingTop: 32 },
  title: { fontSize: 26, fontWeight: '800', color: '#222' },
  sub: { fontSize: 14, color: '#777', marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: '#333', marginTop: 6 },
  input: { height: 48, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: '#222' },
  error: { color: '#c0392b', fontSize: 14 },
  btn: { marginTop: 14, height: 50, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  link: { color: '#EE4D2D', fontSize: 15, fontWeight: '600', marginTop: 10, textAlign: 'center' },
});
