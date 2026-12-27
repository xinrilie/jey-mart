import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { getCart, subscribeCartChanges } from '@/services/api';

export default function CartFab({ hidden = false }: { hidden?: boolean }) {
  const router = useRouter();
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  const refreshCount = useCallback(() => {
    if (!user) {
      setCount(0);
      return () => {};
    }
    let alive = true;
    getCart(user.id)
      .then(({ items }) => {
        if (alive) setCount(items.reduce((s, i) => s + i.qty, 0));
      })
      .catch(() => {
        // keep previous count
      });
    return () => {
      alive = false;
    };
  }, [user]);

  useFocusEffect(refreshCount);

  useEffect(() => {
    return subscribeCartChanges(() => {
      refreshCount();
    });
  }, [refreshCount]);

  if (hidden) return null;

  return (
    <TouchableOpacity
      style={styles.fab}
      onPress={() => router.push(user ? '/(tabs)/cart' : '/login')}
      accessibilityLabel={`Keranjang, ${count} item`}
      accessibilityRole="button"
      activeOpacity={0.85}
    >
      <Ionicons name="cart" size={26} color="#FFFFFF" />
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 82,
    right: 16,
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#EE4D2D',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 4 },
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FFFFFF',
    borderColor: '#EE4D2D',
    borderWidth: 2,
    borderRadius: 12,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: { color: '#EE4D2D', fontSize: 11, fontWeight: '800', lineHeight: 14 },
});
