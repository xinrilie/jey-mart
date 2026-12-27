import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { getSecurityQuestion, resetPassword } from '@/services/api';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [question, setQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const findAccount = async () => {
    setError(null);
    if (!email.trim()) {
      setError('Email wajib diisi');
      return;
    }
    setBusy(true);
    try {
      const q = await getSecurityQuestion(email.trim());
      setQuestion(q);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Email tidak ditemukan');
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async () => {
    setError(null);
    if (!answer.trim() || !newPassword) {
      setError('Jawaban keamanan dan kata sandi baru wajib diisi');
      return;
    }
    if (newPassword.length < 6) {
      setError('Kata sandi baru minimal 6 karakter');
      return;
    }
    setBusy(true);
    try {
      const ok = await resetPassword(email.trim(), answer.trim(), newPassword);
      if (!ok) {
        setError('Jawaban keamanan salah');
        return;
      }
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengatur ulang kata sandi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Lupa Password</Text>
        <Text style={styles.sub}>
          Masukkan email terdaftar dan jawab pertanyaan keamanan untuk mengatur ulang kata sandi.
        </Text>

        {done ? (
          <>
            <Text style={styles.success}>Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.</Text>
            <Pressable style={styles.btn} onPress={() => router.replace('/login')}>
              <Text style={styles.btnText}>Ke Halaman Masuk</Text>
            </Pressable>
          </>
        ) : !question ? (
          <>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="nama@email.com"
              autoCapitalize="none"
              keyboardType="email-address"
              onSubmitEditing={findAccount}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable style={[styles.btn, busy && styles.btnDisabled]} onPress={findAccount} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Lanjutkan</Text>}
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.questionBox}>
              <Text style={styles.questionLabel}>Pertanyaan Keamanan ({email.trim()})</Text>
              <Text style={styles.questionText}>{question}</Text>
            </View>

            <Text style={styles.label}>Jawaban Keamanan</Text>
            <TextInput
              style={styles.input}
              value={answer}
              onChangeText={setAnswer}
              placeholder="Masukkan jawaban"
              autoCapitalize="none"
            />

            <Text style={styles.label}>Password Baru</Text>
            <TextInput
              style={styles.input}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Minimal 6 karakter"
              secureTextEntry
              onSubmitEditing={submitReset}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable style={[styles.btn, busy && styles.btnDisabled]} onPress={submitReset} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Atur Ulang Kata Sandi</Text>}
            </Pressable>

            <Pressable onPress={() => { setQuestion(null); setAnswer(''); setError(null); }}>
              <Text style={styles.link}>Ganti Email</Text>
            </Pressable>
          </>
        )}

        <Link href="/login" asChild>
          <Pressable><Text style={styles.link}>Kembali ke Masuk</Text></Pressable>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 20, gap: 10, paddingTop: 32 },
  title: { fontSize: 26, fontWeight: '800', color: '#222' },
  sub: { fontSize: 14, color: '#666', lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '700', color: '#333', marginTop: 6 },
  input: { height: 48, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: '#222' },
  questionBox: { backgroundColor: '#fff7f4', borderWidth: 1, borderColor: '#ffd6c9', borderRadius: 8, padding: 12, gap: 4, marginTop: 4 },
  questionLabel: { fontSize: 12, fontWeight: '700', color: '#EE4D2D' },
  questionText: { fontSize: 15, fontWeight: '700', color: '#222' },
  error: { color: '#c0392b', fontSize: 14 },
  success: { color: '#1e7d32', fontSize: 15, fontWeight: '600' },
  btn: { marginTop: 14, height: 50, backgroundColor: '#EE4D2D', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  link: { color: '#EE4D2D', fontSize: 15, fontWeight: '600', marginTop: 10, textAlign: 'center' },
});
