import { useCallback, useMemo, useState } from 'react';
import { Dimensions, Image, Share, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import type { Product } from '@/services/types';
import { getProductImageSource } from '@/lib/productImages';
import { fmtRp } from '@/lib/format';
import { useAuth } from '@/providers/AuthProvider';
import { getFanAnglesWorklet, useQuickMenu } from '@/providers/QuickMenuProvider';
import { addToCart, toggleFavorite } from '@/services/api';
import { showAlert } from '@/components/AppAlert';
import * as Haptics from 'expo-haptics';

const PROXIMITY_RADIUS = 92;
const BTN_RADIUS = 98;
const SCREEN_W = Dimensions.get('window').width;
const SCREEN_H = Dimensions.get('window').height;

function computeButtonOffsetsWorklet(
  ox: number,
  oy: number,
  screenW: number,
  screenH: number,
): { dxs: number[]; dys: number[] } {
  'worklet';
  const anglesDeg = getFanAnglesWorklet(ox, oy, screenW, screenH);
  const dxs: number[] = [];
  const dys: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const rad = (anglesDeg[i] * Math.PI) / 180;
    const bx = Math.min(Math.max(ox + BTN_RADIUS * Math.cos(rad), 40), screenW - 40);
    const by = Math.min(Math.max(oy + BTN_RADIUS * Math.sin(rad), 70), screenH - 70);
    dxs.push(bx - ox);
    dys.push(by - oy);
  }
  return { dxs, dys };
}

type QuickMenuBox = {
  action: ((idx: number) => void) | null;
  open: boolean;
  executing: boolean;
  closedAt: number;
  openMenu: (lx: number, ly: number) => void;
  hover: (idx: number) => void;
  finish: (idx: number) => void;
};

function setBoxAction(box: QuickMenuBox, action: ((idx: number) => void) | null) {
  box.action = action;
}
function setBoxOpen(box: QuickMenuBox, open: boolean) {
  box.open = open;
}
function setBoxExecuting(box: QuickMenuBox, executing: boolean) {
  box.executing = executing;
}
function setBoxOpenMenu(box: QuickMenuBox, fn: (lx: number, ly: number) => void) {
  box.openMenu = fn;
}
function setBoxHover(box: QuickMenuBox, fn: (idx: number) => void) {
  box.hover = fn;
}
function setBoxFinish(box: QuickMenuBox, fn: (idx: number) => void) {
  box.finish = fn;
}
function setBoxClosedAt(box: QuickMenuBox, closedAt: number) {
  box.closedAt = closedAt;
}
function nowMs(): number {
  return Date.now();
}
function resetButtonProgress(progress: SharedValue<number>[]) {
  for (let i = 0; i < progress.length; i += 1) {
    progress[i].value = 0;
  }
}
function zeroButtonProgress(progress: SharedValue<number>[]) {
  'worklet';
  for (let i = 0; i < progress.length; i += 1) {
    progress[i].value = 0;
  }
}
function setProgressAt(progress: SharedValue<number>[], index: number, value: number) {
  'worklet';
  progress[index].value = value;
}
function setSharedNumber(sv: SharedValue<number>, value: number) {
  'worklet';
  sv.value = value;
}
function setSharedBool(sv: SharedValue<boolean>, value: boolean) {
  'worklet';
  sv.value = value;
}
function setSharedArray(sv: SharedValue<number[]>, value: number[]) {
  'worklet';
  sv.value = value;
}

export default function ProductCard({
  product,
  onMenuOpenChange,
}: {
  product: Product;
  onMenuOpenChange?: (isOpen: boolean) => void;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { setQuickMenuOpen, setCardData, setActiveIndex, closeMenu, overlayOffsetX, overlayOffsetY, activeIndexSV, buttonProgress } = useQuickMenu();
  const [isFav, setIsFav] = useState<boolean>(false);
  const [cardNode, setCardNode] = useState<ViewInstance | null>(null);
  const [box] = useState<QuickMenuBox>(() => ({
    action: null,
    open: false,
    executing: false,
    closedAt: 0,
    openMenu: () => {},
    hover: () => {},
    finish: () => {},
  }));
  const isMenuOpenSV = useSharedValue(false);
  const activeIdxSV = useSharedValue(-1);
  const btnDx = useSharedValue([0, 0, 0, 0]);
  const btnDy = useSharedValue([0, 0, 0, 0]);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);
  const source = getProductImageSource(product.image_key, product.image_url);
  const comparePrice = product.compare_at_price;
  const hasCompare = comparePrice != null && comparePrice > product.price;
  const pct = hasCompare ? Math.round((1 - product.price / comparePrice) * 100) : 0;
  const showDiscount = hasCompare && pct > 0;
  const handleAction = async (index: number) => {
    if (index === 0) {
      if (!user) {
        router.push('/login');
        return;
      }
      try {
        await addToCart(user.id, product.id, 1);
        showAlert('Berhasil', 'Berhasil ditambahkan ke keranjang');
      } catch (e) {
        showAlert('Gagal', e instanceof Error ? e.message : 'Gagal menambahkan ke keranjang');
      }
    } else if (index === 1) {
      if (!user) {
        router.push('/login');
        return;
      }
      try {
        const r = await toggleFavorite(user.id, product.id);
        setIsFav(r);
        showAlert('Favorit', r ? 'Disimpan ke Favorit' : 'Dihapus dari Favorit');
      } catch (e) {
        showAlert('Gagal', e instanceof Error ? e.message : 'Gagal mengubah favorit');
      }
    } else if (index === 2) {
      Share.share({ message: `${product.name} - ${fmtRp(product.price)} di JeyMart` }).catch(() => {});
    } else if (index === 3) {
      router.push({ pathname: '/product/[id]', params: { id: String(product.id) } });
    }
  };
  const openQuickMenuImpl = (localX: number, localY: number) => {
    setBoxAction(box, handleAction);
    setBoxOpen(box, true);
    setActiveIndex(null);
    if (cardNode) {
      cardNode.measureInWindow((x, y, width, height) => {
        if (!box.open) return;
        const rectX = x - overlayOffsetX.value;
        const rectY = y - overlayOffsetY.value;
        const ox = rectX + localX;
        const oy = rectY + localY;
        const btns = computeButtonOffsetsWorklet(ox, oy, SCREEN_W, SCREEN_H);
        btnDx.value = btns.dxs;
        btnDy.value = btns.dys;
        setCardData({
          product,
          rect: { x: rectX, y: rectY, width, height },
          originX: ox,
          originY: oy,
          isFav,
        });
        setQuickMenuOpen(true);
        onMenuOpenChange?.(true);
      });
    } else {
      setQuickMenuOpen(true);
      onMenuOpenChange?.(true);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };
  const onHoverChangedImpl = (nextIdx: number) => {
    if (!box.open) return;
    setActiveIndex(nextIdx < 0 ? null : nextIdx);
    if (nextIdx >= 0) {
      Haptics.selectionAsync().catch(() => {});
    }
  };
  const finishAndExecuteImpl = (chosenIdx: number) => {
    if (!box.open || box.executing) return;
    setBoxExecuting(box, true);
    const actionFn = box.action;

    setBoxAction(box, null);
    setBoxOpen(box, false);
    setBoxClosedAt(box, nowMs());
    isMenuOpenSV.value = false;
    activeIdxSV.value = -1;
    resetButtonProgress(buttonProgress);
    closeMenu();
    onMenuOpenChange?.(false);

    if (chosenIdx >= 0 && actionFn) {
      actionFn(chosenIdx);
    }

    setTimeout(() => {
      setBoxExecuting(box, false);
    }, 100);
  };
  setBoxOpenMenu(box, openQuickMenuImpl);
  setBoxHover(box, onHoverChangedImpl);
  setBoxFinish(box, finishAndExecuteImpl);
  const openQuickMenu = useCallback((lx: number, ly: number) => {
    box.openMenu(lx, ly);
  }, [box]);
  const onHoverChanged = useCallback((nextIdx: number) => {
    box.hover(nextIdx);
  }, [box]);
  const finishAndExecute = useCallback((chosenIdx: number) => {
    box.finish(chosenIdx);
  }, [box]);
  const onCardTap = useCallback(() => {
    if (box.open || Date.now() - box.closedAt < 350) return;
    router.push({ pathname: '/product/[id]', params: { id: String(product.id) } });
  }, [box, router, product.id]);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .activateAfterLongPress(200)
      .averageTouches(true)
      .maxPointers(1)
      .shouldCancelWhenOutside(false)
      .onStart((event) => {
        'worklet';
        const lx = event.absoluteX - overlayOffsetX.value;
        const ly = event.absoluteY - overlayOffsetY.value;
        const btns = computeButtonOffsetsWorklet(lx, ly, SCREEN_W, SCREEN_H);
        setSharedArray(btnDx, btns.dxs);
        setSharedArray(btnDy, btns.dys);
        setSharedNumber(startTx, event.translationX);
        setSharedNumber(startTy, event.translationY);
        setSharedBool(isMenuOpenSV, true);
        setSharedNumber(activeIdxSV, -1);
        setSharedNumber(activeIndexSV, -1);
        zeroButtonProgress(buttonProgress);
        runOnJS(openQuickMenu)(event.x, event.y);
      })
      .onUpdate((event) => {
        'worklet';
        if (!isMenuOpenSV.value) return;
        const dx = event.translationX - startTx.value;
        const dy = event.translationY - startTy.value;
        const fingerDist = Math.hypot(dx, dy);
        const curIdx = activeIdxSV.value;

        if (fingerDist < 26) {
          zeroButtonProgress(buttonProgress);
          if (curIdx !== -1) {
            setSharedNumber(activeIdxSV, -1);
            setSharedNumber(activeIndexSV, -1);
            runOnJS(onHoverChanged)(-1);
          }
          return;
        }

        let bestIdx = -1;
        let minDist = PROXIMITY_RADIUS;

        for (let i = 0; i < 4; i += 1) {
          const distToBtn = Math.hypot(dx - btnDx.value[i], dy - btnDy.value[i]);
          const p = Math.max(0, Math.min(1, 1 - distToBtn / PROXIMITY_RADIUS));
          setProgressAt(buttonProgress, i, p);

          const effectiveDist = i === curIdx ? distToBtn - 6 : distToBtn;
          if (effectiveDist < minDist) {
            minDist = effectiveDist;
            bestIdx = i;
          }
        }

        if (bestIdx !== curIdx) {
          setSharedNumber(activeIdxSV, bestIdx);
          setSharedNumber(activeIndexSV, bestIdx);
          runOnJS(onHoverChanged)(bestIdx);
        }
      })
      .onFinalize(() => {
        'worklet';
        const idx = activeIdxSV.value;
        setSharedBool(isMenuOpenSV, false);
        setSharedNumber(activeIdxSV, -1);
        setSharedNumber(activeIndexSV, -1);
        zeroButtonProgress(buttonProgress);
        runOnJS(finishAndExecute)(idx);
      });

    const tap = Gesture.Tap().onEnd((_e, success) => {
      'worklet';
      if (success) {
        runOnJS(onCardTap)();
      }
    });

    return Gesture.Exclusive(pan, tap);
  }, [overlayOffsetX, overlayOffsetY, isMenuOpenSV, activeIdxSV, activeIndexSV, btnDx, btnDy, startTx, startTy, buttonProgress, openQuickMenu, onHoverChanged, finishAndExecute, onCardTap]);

  return (
    <View style={styles.wrapper}>
      <GestureDetector gesture={gesture}>
        <View ref={setCardNode} collapsable={false} style={styles.card}>
          <View style={styles.imageWrap}>
            <Image source={source} style={styles.image} resizeMode="cover" />
            {showDiscount ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>-{pct}%</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={2}>
              {product.name}
            </Text>
            {hasCompare ? <Text style={styles.comparePrice}>{fmtRp(comparePrice)}</Text> : null}
            <Text style={styles.price}>{fmtRp(product.price)}</Text>
            <Text style={styles.meta}>
              {'★'} {product.rating.toFixed(1)} | Terjual {product.sold_count}
            </Text>
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  card: { flex: 1, backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#eee' },
  imageWrap: { position: 'relative' },
  image: { width: '100%', height: 140, backgroundColor: '#f5f5f5' },
  badge: { position: 'absolute', top: 8, left: 8, backgroundColor: '#EE4D2D', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  body: { padding: 10, gap: 4 },
  name: { fontSize: 14, fontWeight: '600', color: '#222', minHeight: 36 },
  comparePrice: { fontSize: 12, color: '#999', textDecorationLine: 'line-through' },
  price: { fontSize: 15, fontWeight: '800', color: '#EE4D2D' },
  meta: { fontSize: 12, color: '#888' },
});
