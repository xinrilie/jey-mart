import { Pressable, StyleSheet, Text, View } from 'react-native';

interface Props {
  value: number;
  onChange: (qty: number) => void;
  max?: number;
  min?: number;
}

export default function QtyStepper({ value, onChange, max = 999, min = 1 }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.btn, value <= min && styles.disabled]}
        onPress={() => value > min && onChange(value - 1)}
        accessibilityLabel="Kurangi jumlah"
      >
        <Text style={styles.btnText}>-</Text>
      </Pressable>
      <Text style={styles.value}>{value}</Text>
      <Pressable
        style={[styles.btn, value >= max && styles.disabled]}
        onPress={() => value < max && onChange(value + 1)}
        accessibilityLabel="Tambah jumlah"
      >
        <Text style={styles.btnText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, overflow: 'hidden', backgroundColor: '#fff' },
  btn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f7f7f7' },
  disabled: { opacity: 0.4 },
  btnText: { fontSize: 18, fontWeight: '700', color: '#333' },
  value: { minWidth: 36, textAlign: 'center', fontSize: 15, fontWeight: '700', color: '#222' },
});
