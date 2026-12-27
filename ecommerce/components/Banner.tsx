import { useRef, useState } from 'react';
import { Dimensions, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { productImages } from '@/lib/productImages';

// Promo slides: local images, each taps through to a real destination (R-26).
// Purpose: swipe browsing like marketplace home banners; dots show position (R-19).
const SLIDES: { image: number; label: string; href: string; params?: Record<string, string> }[] = [
  { image: productImages.banner, label: 'Promo Hari Ini', href: '/(tabs)/products', params: { q: '' } },
  { image: productImages.p01, label: 'Elektronik Pilihan', href: '/(tabs)/products' },
  { image: productImages.p07, label: 'Perawatan Wajah', href: '/product/[id]', params: { id: '7' } },
];

const WIDTH = Dimensions.get('window').width - 24; // list padding 12 each side

export default function Banner() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const go = (i: number) => {
    setIndex(i);
    listRef.current?.scrollToIndex({ index: i, animated: true });
  };

  return (
    <View style={styles.wrap}>
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s, i) => String(i)}
        getItemLayout={(_, i) => ({ length: WIDTH, offset: WIDTH * i, index: i })}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / WIDTH);
          setIndex(Math.min(Math.max(i, 0), SLIDES.length - 1));
        }}
        renderItem={({ item, index: i }) => (
          <Pressable
            style={styles.slide}
            accessibilityLabel={item.label}
            onPress={() =>
              item.href === '/product/[id]'
                ? router.push({ pathname: '/product/[id]', params: { id: item.params?.id ?? '7' } })
                : router.push({ pathname: '/(tabs)/products', params: item.params as never })
            }
          >
            <Image source={item.image} style={styles.img} resizeMode="cover" accessibilityLabel={item.label} />
            <View style={styles.caption}>
              <Text style={styles.captionText} numberOfLines={1}>{item.label}</Text>
            </View>
            <View style={styles.counterWrap}>
              <Text style={styles.counter}>{i + 1}/{SLIDES.length}</Text>
            </View>
          </Pressable>
        )}
      />
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <Pressable
            key={s.label}
            style={styles.dotHit}
            accessibilityLabel={`Slide ${i + 1}: ${s.label}`}
            onPress={() => go(i)}
          >
            <View style={[styles.dot, i === index && styles.dotActive]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 150 + 28 + 8 },
  slide: { width: WIDTH, height: 150, borderRadius: 12, overflow: 'hidden', backgroundColor: '#ffe9e3' },
  img: { width: '100%', height: '100%' },
  caption: { position: 'absolute', left: 10, bottom: 10, maxWidth: '60%', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, overflow: 'hidden' },
  captionText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  counterWrap: { position: 'absolute', right: 10, bottom: 10, maxWidth: '30%' },
  counter: { color: '#fff', fontSize: 11, fontWeight: '700', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 2, marginTop: 8 },
  dotHit: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ccc' },
  dotActive: { width: 18, backgroundColor: '#EE4D2D' },
});
