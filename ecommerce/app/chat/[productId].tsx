import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { getProductById } from '@/services/api';
import { fmtRp } from '@/lib/format';
import EmptyState from '@/components/EmptyState';

interface Message {
  id: string;
  from: 'seller' | 'me';
  text: string;
}

const REPLIES = [
  'Siap, produk masih tersedia. Silakan langsung checkout ya kak.',
  'Terima kasih sudah bertanya. Boleh tanya kebutuhan lain juga.',
  'Stok aman kak, pengiriman flat ongkir. Silakan diorder.',
];

export default function ChatScreen() {
  const params = useLocalSearchParams<{ productId: string }>();
  const productId = Number(params.productId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const replyIndex = useRef(0);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    let alive = true;
    getProductById(productId)
      .then((product) => {
        if (!alive) return;
        if (!product) {
          setError('Produk tidak ditemukan');
          return;
        }
        setMessages([
          {
            id: 'seed',
            from: 'seller',
            text: `Halo kak, terima kasih sudah mampir. Produk ${product.name} harga ${fmtRp(product.price)}, stok ${product.stock}. Ada yang bisa dibantu?`,
          },
        ]);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Gagal membuka chat'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [productId]);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const send = () => {
    const text = input.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { id: `me-${Date.now()}`, from: 'me', text }]);
    setInput('');
    setTimeout(() => {
      const reply = REPLIES[replyIndex.current % REPLIES.length];
      replyIndex.current += 1;
      setMessages((prev) => [...prev, { id: `seller-${Date.now()}`, from: 'seller', text: reply }]);
    }, 800);
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color="#EE4D2D" size="large" /><Text style={styles.muted}>Membuka chat...</Text></View>;
  }
  if (error) {
    return <EmptyState title="Chat tidak tersedia" message={error} actionLabel="Ke Beranda" actionHref="/(tabs)/home" />;
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.demoBar}><Text style={styles.demoText}>Demo — balasan otomatis</Text></View>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={[styles.bubbleRow, item.from === 'me' ? styles.meRow : styles.sellerRow]}>
            <View style={[styles.bubble, item.from === 'me' ? styles.meBubble : styles.sellerBubble]}>
              <Text style={[styles.bubbleText, item.from === 'me' && styles.meText]}>{item.text}</Text>
            </View>
          </View>
        )}
      />
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Tulis pesan..."
          placeholderTextColor="#999"
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <Pressable style={styles.sendBtn} onPress={send} accessibilityLabel="Kirim">
          <Text style={styles.sendText}>Kirim</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#fff' },
  muted: { color: '#777', fontSize: 14 },
  demoBar: { backgroundColor: '#fff3e0', paddingVertical: 8, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#ffe0b2' },
  demoText: { fontSize: 12, fontWeight: '700', color: '#e65100' },
  list: { padding: 12, gap: 8, paddingBottom: 16 },
  bubbleRow: { flexDirection: 'row' },
  meRow: { justifyContent: 'flex-end' },
  sellerRow: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  sellerBubble: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee' },
  meBubble: { backgroundColor: '#EE4D2D' },
  bubbleText: { fontSize: 14, color: '#222', lineHeight: 20 },
  meText: { color: '#fff' },
  inputRow: { flexDirection: 'row', gap: 8, padding: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#eee' },
  input: { flex: 1, height: 44, borderWidth: 1, borderColor: '#ddd', borderRadius: 22, paddingHorizontal: 14, fontSize: 15, color: '#222' },
  sendBtn: { height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center' },
  sendText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
