import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Dimensions, Image, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Reanimated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { getProductImageSource } from '@/lib/productImages';
import { fmtRp } from '@/lib/format';
import type { Product } from '@/services/types';

const SCREEN_W = Dimensions.get('window').width;
const SCREEN_H = Dimensions.get('window').height;
const BTN_SIZE = 54;
const BTN_RADIUS = 98;

export interface QuickMenuCardData {
  product: Product;
  rect: { x: number; y: number; width: number; height: number };
  originX: number;
  originY: number;
  isFav: boolean;
}

export interface QuickMenuState {
  isQuickMenuOpen: boolean;
  setQuickMenuOpen: (open: boolean) => void;
  cardData: QuickMenuCardData | null;
  setCardData: (data: QuickMenuCardData | null) => void;
  activeIndex: number | null;
  setActiveIndex: (index: number | null) => void;
  closeMenu: () => void;
  overlayOffsetX: SharedValue<number>;
  overlayOffsetY: SharedValue<number>;
  activeIndexSV: SharedValue<number>;
  buttonProgress: SharedValue<number>[];
}

const QuickMenuContext = createContext<QuickMenuState | null>(null);

export function useQuickMenu(): QuickMenuState {
  const ctx = useContext(QuickMenuContext);
  if (!ctx) throw new Error('useQuickMenu must be used within QuickMenuProvider');
  return ctx;
}

export function getFanAnglesWorklet(ox: number, oy: number, screenW: number, screenH: number): number[] {
  'worklet';
  const isRight = ox > screenW * 0.5;
  const isTop = oy < 220;
  const isBottom = oy > screenH - 220;

  if (isRight) {
    if (isTop) return [72, 110, 148, 186];
    if (isBottom) return [174, 212, 250, 288];
    return [115, 158, 201, 244];
  }
  if (isTop) return [-6, 32, 70, 108];
  if (isBottom) return [-108, -70, -32, 6];
  return [-64, -21, 22, 65];
}

export function computeButtonPositions(ox: number, oy: number) {
  const anglesDeg = getFanAnglesWorklet(ox, oy, SCREEN_W, SCREEN_H);
  return anglesDeg.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: Math.min(Math.max(ox + BTN_RADIUS * Math.cos(rad), 40), SCREEN_W - 40),
      y: Math.min(Math.max(oy + BTN_RADIUS * Math.sin(rad), 70), SCREEN_H - 70),
    };
  });
}

const RadialButton = memo(function RadialButton({
  index,
  progress,
  activeIndexSV,
  bloomSV,
  icon,
  btn,
  originX,
  originY,
}: {
  index: number;
  progress: SharedValue<number>;
  activeIndexSV: SharedValue<number>;
  bloomSV: SharedValue<number>;
  icon: ComponentProps<typeof Ionicons>['name'];
  btn: { x: number; y: number };
  originX: number;
  originY: number;
}) {
  const dxFromFinal = originX - btn.x;
  const dyFromFinal = originY - btn.y;

  const anchorStyle = useAnimatedStyle(() => {
    const b = bloomSV.value;
    return {
      transform: [
        { translateX: interpolate(b, [0, 1], [dxFromFinal, 0]) },
        { translateY: interpolate(b, [0, 1], [dyFromFinal, 0]) },
        { scale: b },
      ],
    };
  });

  const activeScale = useDerivedValue(() =>
    withSpring(activeIndexSV.value === index ? 1.35 : 1, { damping: 14, stiffness: 320, mass: 0.6 }),
  );

  const activeStyle = useAnimatedStyle(() => {
    const isActive = activeIndexSV.value === index;
    const scale = isActive ? activeScale.value : interpolate(progress.value, [0, 1], [1, 1.12]);
    const bgColor = isActive
      ? '#EE4D2D'
      : interpolateColor(progress.value, [0, 0.5], ['#1E1E20', '#38221E']);

    return {
      transform: [{ scale }],
      backgroundColor: bgColor,
      borderColor: isActive ? '#FFFFFF' : 'rgba(255,255,255,0.28)',
      borderWidth: isActive ? 2 : 1,
    };
  });

  return (
    <Reanimated.View
      pointerEvents="none"
      style={[
        styles.buttonAnchor,
        {
          left: btn.x - BTN_SIZE / 2,
          top: btn.y - BTN_SIZE / 2,
        },
        anchorStyle,
      ]}
    >
      <Reanimated.View style={[styles.actionCircle, activeStyle]}>
        <Ionicons name={icon} size={24} color="#FFFFFF" />
      </Reanimated.View>
    </Reanimated.View>
  );
});

function HoverLabel({ isFav }: { isFav: boolean }) {
  const { activeIndex } = useQuickMenu();
  if (activeIndex === null) return null;
  const labels = [
    'Tambah ke Keranjang',
    isFav ? 'Hapus dari Favorit' : 'Simpan ke Favorit',
    'Bagikan Produk',
    'Lihat Detail',
  ];
  return (
    <View pointerEvents="none" style={styles.hoverLabelWrap}>
      <Text style={styles.hoverLabelText}>{labels[activeIndex]}</Text>
    </View>
  );
}

const QuickMenuOverlay = memo(function QuickMenuOverlay({
  isQuickMenuOpen,
  cardData,
  overlayRef,
  onOverlayLayout,
  activeIndexSV,
  buttonProgress,
}: {
  isQuickMenuOpen: boolean;
  cardData: QuickMenuCardData | null;
  overlayRef: React.RefObject<ViewInstance | null>;
  onOverlayLayout: () => void;
  activeIndexSV: SharedValue<number>;
  buttonProgress: SharedValue<number>[];
}) {
  const bloomSV = useSharedValue(0);

  useEffect(() => {
    if (!isQuickMenuOpen || !cardData) {
      bloomSV.value = 0;
      return;
    }
    bloomSV.value = 0;
    bloomSV.value = withSpring(1, { damping: 18, stiffness: 360, mass: 0.7 });
  }, [isQuickMenuOpen, cardData, bloomSV]);

  const product = cardData?.product;
  const source = product ? getProductImageSource(product.image_key, product.image_url) : getProductImageSource('p01');
  const comparePrice = product?.compare_at_price;
  const hasCompare = product != null && comparePrice != null && comparePrice > product.price;
  const isFav = cardData?.isFav ?? false;
  const icons: ComponentProps<typeof Ionicons>['name'][] = [
    'cart',
    isFav ? 'heart' : 'heart-outline',
    'share-social',
    'eye',
  ];
  const buttons = cardData ? computeButtonPositions(cardData.originX, cardData.originY) : [];
  const rotate = (cardData?.originX ?? SCREEN_W / 2) < SCREEN_W / 2 ? '2deg' : '-2deg';

  return (
    <View
      ref={overlayRef}
      collapsable={false}
      onLayout={onOverlayLayout}
      style={[styles.overlay, { zIndex: 9999 }]}
      pointerEvents="box-none"
    >
      {isQuickMenuOpen && cardData && product ? (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.88)' }]} pointerEvents="none" />
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <View
              pointerEvents="none"
              style={[
                styles.clonedCard,
                {
                  left: cardData.rect.x,
                  top: cardData.rect.y,
                  width: cardData.rect.width,
                  height: cardData.rect.height,
                  transform: [{ scale: 1.03 }, { rotate }],
                },
              ]}
            >
              <Image source={source} style={styles.clonedCardImage} resizeMode="cover" />
              <View style={styles.clonedCardBody}>
                <Text style={styles.clonedName} numberOfLines={2}>
                  {product.name}
                </Text>
                {hasCompare ? <Text style={styles.clonedComparePrice}>{fmtRp(comparePrice)}</Text> : null}
                <Text style={styles.clonedPrice}>{fmtRp(product.price)}</Text>
              </View>
            </View>
            {buttons.map((btn, idx) => (
              <RadialButton
                key={idx}
                index={idx}
                progress={buttonProgress[idx]}
                activeIndexSV={activeIndexSV}
                bloomSV={bloomSV}
                icon={icons[idx]}
                btn={btn}
                originX={cardData.originX}
                originY={cardData.originY}
              />
            ))}
            <HoverLabel isFav={isFav} />
          </View>
        </>
      ) : null}
    </View>
  );
});

export function QuickMenuProvider({ children }: { children: ReactNode }) {
  const [isQuickMenuOpen, setQuickMenuOpenState] = useState(false);
  const [cardData, setCardDataState] = useState<QuickMenuCardData | null>(null);
  const [activeIndex, setActiveIndexState] = useState<number | null>(null);
  const overlayRef = useRef<ViewInstance | null>(null);
  const overlayOffsetX = useSharedValue(0);
  const overlayOffsetY = useSharedValue(0);
  const activeIndexSV = useSharedValue(-1);
  const btnProgress0 = useSharedValue(0);
  const btnProgress1 = useSharedValue(0);
  const btnProgress2 = useSharedValue(0);
  const btnProgress3 = useSharedValue(0);
  const buttonProgress = useMemo<SharedValue<number>[]>(
    () => [btnProgress0, btnProgress1, btnProgress2, btnProgress3],
    [btnProgress0, btnProgress1, btnProgress2, btnProgress3],
  );

  const measureOverlay = useCallback(() => {
    requestAnimationFrame(() => {
      overlayRef.current?.measureInWindow((x, y) => {
        overlayOffsetX.value = x;
        overlayOffsetY.value = y;
      });
    });
  }, [overlayOffsetX, overlayOffsetY]);

  useEffect(() => {
    measureOverlay();
  }, [measureOverlay]);

  const setQuickMenuOpen = useCallback((open: boolean) => {
    setQuickMenuOpenState(open);
  }, []);
  const setCardData = useCallback((data: QuickMenuCardData | null) => {
    setCardDataState(data);
  }, []);
  const setActiveIndex = useCallback((index: number | null) => {
    setActiveIndexState(index);
  }, []);
  const closeMenu = useCallback(() => {
    activeIndexSV.set(-1);
    setActiveIndexState(null);
    setCardDataState(null);
    setQuickMenuOpenState(false);
  }, [activeIndexSV]);
  const value = useMemo<QuickMenuState>(
    () => ({ isQuickMenuOpen, setQuickMenuOpen, cardData, setCardData, activeIndex, setActiveIndex, closeMenu, overlayOffsetX, overlayOffsetY, activeIndexSV, buttonProgress }),
    [isQuickMenuOpen, setQuickMenuOpen, cardData, setCardData, activeIndex, setActiveIndex, closeMenu, overlayOffsetX, overlayOffsetY, activeIndexSV, buttonProgress],
  );
  return (
    <QuickMenuContext.Provider value={value}>
      {children}
      <QuickMenuOverlay
        isQuickMenuOpen={isQuickMenuOpen}
        cardData={cardData}
        overlayRef={overlayRef}
        onOverlayLayout={measureOverlay}
        activeIndexSV={activeIndexSV}
        buttonProgress={buttonProgress}
      />
    </QuickMenuContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  clonedCard: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#EEEEEE',
    elevation: 14,
  },
  clonedCardImage: {
    width: '100%',
    height: 140,
    backgroundColor: '#F5F5F5',
  },
  clonedCardBody: {
    padding: 10,
    gap: 4,
  },
  clonedName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#222222',
    minHeight: 36,
  },
  clonedComparePrice: {
    fontSize: 12,
    color: '#999999',
    textDecorationLine: 'line-through',
  },
  clonedPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: '#EE4D2D',
  },
  buttonAnchor: {
    position: 'absolute',
    width: BTN_SIZE,
    height: BTN_SIZE,
  },
  actionCircle: {
    width: BTN_SIZE,
    height: BTN_SIZE,
    borderRadius: BTN_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    elevation: 8,
  },
  hoverLabelWrap: {
    position: 'absolute',
    bottom: 90,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  hoverLabelText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
