import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { AuthProvider } from '@/providers/AuthProvider';
import { QuickMenuProvider } from '@/providers/QuickMenuProvider';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.fill}>
      <AuthProvider>
        <QuickMenuProvider>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: '#EE4D2D' },
              headerTintColor: '#fff',
              headerTitleStyle: { fontWeight: '700' },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ title: 'Masuk' }} />
            <Stack.Screen name="register" options={{ title: 'Daftar Akun' }} />
            <Stack.Screen name="forgot-password" options={{ title: 'Lupa Password' }} />
            <Stack.Screen name="product/[id]" options={{ title: 'Detail Produk' }} />
            <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
            <Stack.Screen name="order-success" options={{ title: 'Pesanan Berhasil' }} />
            <Stack.Screen name="orders" options={{ title: 'Riwayat Pesanan' }} />
            <Stack.Screen name="order/[id]" options={{ title: 'Lacak Pesanan' }} />
            <Stack.Screen name="chat/[productId]" options={{ title: 'Chat Penjual' }} />
            <Stack.Screen name="addresses" options={{ title: 'Alamat' }} />
            <Stack.Screen name="favorites" options={{ title: 'Favorit Saya' }} />
          </Stack>
        </QuickMenuProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
