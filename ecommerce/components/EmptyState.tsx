import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

interface Props {
  title: string;
  message?: string;
  actionLabel?: string;
  actionHref?: string;
}

export default function EmptyState({ title, message, actionLabel, actionHref }: Props) {
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && actionHref ? (
        <Pressable style={styles.btn} onPress={() => router.push(actionHref as never)}>
          <Text style={styles.btnText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: '#222', textAlign: 'center' },
  message: { fontSize: 14, color: '#777', textAlign: 'center' },
  btn: { marginTop: 8, backgroundColor: '#EE4D2D', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 12 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
