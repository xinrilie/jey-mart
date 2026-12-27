import { Tabs, useSegments } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import type { ColorValue } from 'react-native';
import CartFab from '@/components/CartFab';

type TabIconName = ComponentProps<typeof SymbolView>['name'];
type TabIconProps = { color: ColorValue; size: number };

function HomeIcon({ color, size }: TabIconProps) {
  return <SymbolView name={{ ios: 'house', android: 'home', web: 'home' } satisfies TabIconName} size={size} tintColor={typeof color === 'string' ? color : undefined} />;
}

function ProductsIcon({ color, size }: TabIconProps) {
  return <SymbolView name={{ ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' } satisfies TabIconName} size={size} tintColor={typeof color === 'string' ? color : undefined} />;
}

function PromoIcon({ color, size }: TabIconProps) {
  return <SymbolView name={{ ios: 'tag', android: 'local_offer', web: 'local_offer' } satisfies TabIconName} size={size} tintColor={typeof color === 'string' ? color : undefined} />;
}

function ProfileIcon({ color, size }: TabIconProps) {
  return <SymbolView name={{ ios: 'person', android: 'person', web: 'person' } satisfies TabIconName} size={size} tintColor={typeof color === 'string' ? color : undefined} />;
}

export default function TabsLayout() {
  const segments = useSegments();
  const route = segments[segments.length - 1];
  const hideFab = route === 'cart' || route === 'profile';

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#EE4D2D',
        tabBarInactiveTintColor: '#666',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: '#eee',
          height: 68,
          paddingBottom: 12,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Beranda',
          tabBarIcon: HomeIcon,
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: 'Produk',
          tabBarIcon: ProductsIcon,
        }}
      />
      <Tabs.Screen
        name="promo"
        options={{
          title: 'Promo',
          tabBarIcon: PromoIcon,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{ title: 'Keranjang', href: null }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ProfileIcon,
        }}
      />
    </Tabs>
    <CartFab hidden={hideFab} />
    </View>
  );
}
