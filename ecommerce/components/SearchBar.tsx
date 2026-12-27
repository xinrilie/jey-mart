import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function SearchBar({ initialQuery = '', autoFocus = false, withButton = true }: { initialQuery?: string; autoFocus?: boolean; withButton?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);

  const submit = () => {
    const q = value.trim();
    router.push({ pathname: '/(tabs)/products', params: q ? { q } : {} });
  };

  return (
    <View style={styles.row}>
      <View style={styles.field}>
        <Ionicons name="search" size={18} color="#EE4D2D" style={styles.iconLeft} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={setValue}
          placeholder="Cari di JeyMart..."
          placeholderTextColor="#999"
          returnKeyType="search"
          autoFocus={autoFocus}
          onSubmitEditing={submit}
        />
        {value.length > 0 ? (
          <Pressable style={styles.clear} onPress={() => setValue('')} accessibilityLabel="Hapus pencarian">
            <Text style={styles.clearText}>×</Text>
          </Pressable>
        ) : null}
      </View>
      {withButton ? (
        <Pressable style={styles.btn} onPress={submit} accessibilityLabel="Cari">
          <Ionicons name="search" size={20} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#ddd', paddingLeft: 12, minHeight: 44 },
  input: { flex: 1, height: 44, paddingHorizontal: 8, fontSize: 15, color: '#222' },
  btn: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#EE4D2D', alignItems: 'center', justifyContent: 'center' },
  iconLeft: { marginRight: 2 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 20, color: '#999', fontWeight: '700' },
});
