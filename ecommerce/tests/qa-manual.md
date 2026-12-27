# Manual QA checklist — Expo Web e-commerce (owner run in browser)

Tick each box in a **fresh browser profile** (new Chrome/Edge profile window, or clear site data first). Data lives in IndexedDB/OPFS **per origin**, so a different port = a different database. Always use the exact origin below.

## 0. Start server (exact port)

- [ ] In `ecommerce/`: run `npx expo start --web`
- [ ] Console shows `Waiting on http://localhost:8081`
- [ ] Open **http://localhost:8081/** — app loads (Beranda), no DB error screen ("Gagal memuat database")
- [ ] DevTools → Network → reload `/`: response headers show `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`
- [ ] Only **one tab** of the app open at a time (OPFS/SQLite web locks: second tab may hang or fail to load DB)

## 1. Guest view

- [ ] Home shows banner + product grid (Produk Unggulan)
- [ ] Tap a product card → product detail opens (image, price Rp, rating/terjual, stok, deskripsi)
- [ ] Favorite (heart) while logged out → redirected to Masuk
- [ ] "+ Keranjang" logged out → redirected to Masuk
- [ ] "Beli Sekarang" logged out → redirected to Masuk
- [ ] Cart tab logged out → "Masuk dulu untuk melihat keranjang" + Masuk button
- [ ] Profile tab logged out → "Masuk dulu" + Masuk button
- [ ] Open `/checkout` directly logged out → "Masuk dulu untuk checkout"
- [ ] Open `/orders` directly logged out → "Masuk dulu untuk melihat riwayat"
- [ ] Open `/addresses` directly logged out → "Masuk dulu untuk mengelola alamat"
- [ ] Share icon on detail → feedback "Teks produk disalin" (check clipboard paste works)
- [ ] Chat icon on detail → chat opens with seed seller message + "Demo — balasan otomatis" bar (available logged out too — known minor)
- [ ] Header cart icon logged out → Masuk; header Akun icon logged out → Masuk

## 2. Register → login → session persist

- [ ] Daftar Akun: submit empty → error "Nama, email, dan kata sandi wajib diisi"
- [ ] Password < 6 chars → error "Kata sandi minimal 6 karakter"
- [ ] Register new account (unique email) → lands on Beranda, logged in
- [ ] Register same email again → error "Email already registered"
- [ ] Reload page → still logged in (session persisted)
- [ ] Keluar (Profile) → back to Beranda, logged out; reload → still logged out
- [ ] Login wrong password → "Email atau kata sandi salah", stays on Masuk
- [ ] Login unknown email → same error
- [ ] Login with correct credentials → Beranda, logged in

## 3. Demo account

- [ ] Login `jey@demo` / `demo123` → succeeds
- [ ] Profile shows Demo User, default address "Rumah" exists
- [ ] Wrong demo password (`jey@demo` / `wrong`) → rejected

## 4. Forgot password (demo reset)

- [ ] Unknown email → "Email tidak ditemukan"
- [ ] Password baru < 6 → error
- [ ] Existing email + new password → success message, "Ke Halaman Masuk"
- [ ] Old password now fails; new password works
- [ ] (Reset again to `demo123` if you changed the demo account)

## 5. Browse / filter / sort

- [ ] Products tab: search text filters by name (debounce ~300ms)
- [ ] Category chips filter (Semua / Elektronik / Fashion / Rumah Tangga / Kecantikan / Olahraga)
- [ ] Sort chips: Nama A-Z, Harga Termurah, Harga Termahal, Rating Tertinggi, Terlaris — order changes
- [ ] Search from Home search bar → lands on Products with query applied
- [ ] No-result search → "Tidak ada produk"

## 6. Product detail

- [ ] Qty stepper `+` stops at stock (no higher value reachable)
- [ ] Qty `-` stops at 1
- [ ] Favorite toggles heart state + feedback text; toggle off again works
- [ ] "+ Keranjang" → feedback "Produk ditambahkan ke keranjang"
- [ ] "Beli Sekarang" → adds to cart and lands on Checkout
- [ ] Stock habis product (if any) → buttons disabled, "Stok habis" text

## 7. Cart

- [ ] Line subtotal = price × qty; footer Total = sum of lines
- [ ] Qty `+`/`-` in cart updates totals; `+` stops at stock
- [ ] Hapus removes item (cart back to empty state)
- [ ] Re-add same product → qty merges (not duplicate rows)
- [ ] Checkout button → checkout screen

## 8. Checkout → order success

- [ ] Default address pre-selected (demo account)
- [ ] New account with no address: inline address form shown; empty submit → alert "Lengkapi alamat baru"
- [ ] Payment COD selectable; Transfer Manual selectable (both labeled Mock)
- [ ] Ringkasan: Subtotal (n item) + Ongkir Rp10.000 = Total
- [ ] Buat Pesanan → success screen: "Pesanan berhasil", order number `PK-YYYYMMDD-####`
- [x] **Check: line items "Produk xQty" visible on success screen?** — FIXED (§16): `order-success.tsx:62-67` renders items. Owner browser re-check queued.
- [ ] Cart empty after ordering; product stock decreased by qty; sold count increased
- [ ] Lacak Pesanan button → tracking screen; OK button → Beranda

## 9. Orders / tracking

- [ ] Riwayat Pesanan lists the order (number, date, total, status chip)
- [ ] Tap order → tracking timeline: Diproses → Dikirim → Selesai advances by elapsed time (refresh/wait; steps: <2min diproses, 2–5min dikirim, >5min selesai)
- [x] **Check on fresh order (<2 min): status should be Diproses.** — FIXED (§16): `createOrder` return-select included `created_at_ms`, UTC `'Z'` fallback in `computeTrackingStatus` + `fmtTanggal`. Verified `TZ=Asia/Jakarta`. Owner browser re-check queued.
- [ ] Tracking page shows payment method label (COD / Transfer Manual (Mock))

## 10. Addresses

- [ ] Add address with "Jadikan alamat utama" → becomes • Utama; previous default cleared
- [ ] Jadikan Utama on another address swaps default (only one Utama at a time)
- [ ] Ubah prefills form; Simpan updates; Batal Ubah cancels
- [ ] Hapus asks confirmation; deleting the default leaves no default (checkout then requires inline address — verify)
- [ ] Checkout uses the selected/default address

## 11. Profile

- [ ] Change name → Simpan → success alert, header/name updated everywhere
- [ ] Alamat row → addresses screen; Riwayat Pesanan row → orders screen
- [ ] Keluar → logged out, back to Beranda

## 12. Chat

- [ ] Type message → Kirim appends bubble; seller auto-reply arrives ~800ms later, cycles 3 replies
- [ ] Enter key in input also sends

## 13. Persistence / OPFS limits (known platform limits)

- [ ] Refresh page → DB persists (users, cart, orders intact)
- [ ] Close and reopen tab on same origin `http://localhost:8081` → data intact
- [ ] Open app on a **different port** (e.g. 8082) → fresh empty DB (Per-origin storage: each origin has its own DB — expected, not a bug)
- [ ] **One tab only**: opening a second tab on same origin may block/fail DB open (expo-sqlite web / OPFS lock) — close extra tabs if app hangs on "Memuat..."
- [ ] Clear site data (DevTools → Application → Clear site data) → DB + session wiped; app returns to seed state (demo account back), expected
- [ ] Incognito/private window → own storage; closing window discards data
- [ ] No network needed after load: images are local; toggling offline still shows products

## Failure signs to report

- DB error screen on load → check COOP/COEP headers + single tab + exact port 8081
- Stuck on "Memuat..." → second tab holding OPFS lock; close it and reload
- Data "lost" → probably wrong port/origin or clear-site-data, not necessarily a bug

## 14. Tab bar fix verification (automated, 2026-12-13)

- [x] `app/(tabs)/_layout.tsx`: single label source = `title` only (lines 21-24), no custom `tabBarLabel`; `TabIcon` (lines 4-6) renders `View` only, no `Text`; `tabBarLabelStyle` line 18; `tabBarStyle` height 64 / paddingBottom 8 / paddingTop 6 line 17
- [x] Grep `app/**`: no other `tabBarLabel` + `title` duplicate (only `tabBarLabelStyle` match)
- [x] `npx tsc --noEmit` exit 0, zero errors (incl. `src/`)
- [x] `npx expo export --platform web` exit 0 (918 modules), `dist/` removed, no expo/metro process left
- [x] Banner paging+dots wired (`components/Banner.tsx:32,36-39,58-69`), favorites route registered (`app/_layout.tsx:83`, `app/favorites.tsx` exists), search clear buttons (`components/SearchBar.tsx:28-32`, `app/(tabs)/products.tsx:75-79`)

## 15. NativeTabs / JoyMart verification (automated, 2026-12-13, tester)

- [x] Tab labels: `NativeTabs.Trigger.Label` present on all 4 tabs (`app/(tabs)/_layout.tsx:7,11,15,19` Beranda/Produk/Keranjang/Profil). Installed expo-router ~58 web view always renders `title` span (`node_modules/expo-router/build/native-tabs/NativeTabsView.web.js:91-95`); iOS passes `title` to screens tab item (`NativeTabsView.ios.js:156`). **FAIL (Android only):** icons are `sf=`-only (`_layout.tsx:8,12,16,20`); Android icon converter drops `sf` (returns undefined — `optionsIconConverter.android.js` convert fn falls through), and Android appearance defaults to `LABEL_VISIBILITY_AUTO` (`react-native-screens TabsAppearanceApplicator.kt:180`), which with 4 tabs shows label only on selected tab → unselected Android tabs render blank (no icon, no label). No `labelVisibilityMode='labeled'` set (`_layout.tsx:5` bare `<NativeTabs>`).
- [x] Stack headers: root `(tabs)` screen `headerShown: false` (`app/_layout.tsx:72`) → no tab shows a Stack header title. home = in-screen JoyMart brand header (`home.tsx:34-52`) + "Produk Unggulan" (`home.tsx:63`); products = in-screen white search/filter block, no title text (`products.tsx:64-110`); cart = no header/title at all, list/`EmptyState` only (`cart.tsx:71-85`); profile = avatar/name/email card first, no title (`profile.tsx:49-55`). None wrong; cart/profile title-less (minor).
- [x] JoyMart home header: wordmark "JoyMart" (`home.tsx:37`), tagline single-line `numberOfLines={1}` (`home.tsx:38`), SearchBar below brand row (`home.tsx:51`), Keranjang/Akun `minWidth: 52, minHeight: 44` (`home.tsx:91`).
- [x] Banner: caption `maxWidth: '60%'` (`Banner.tsx:80`), counter right `maxWidth: '30%'` (`Banner.tsx:82`) — no overlap at current label lengths; dots active elongated 8→18 brand color (`Banner.tsx:86-87`); fixed wrap height `150+28+8=186` (`Banner.tsx:77-78,84-85`) — no shift; paging intact `pagingEnabled`+`getItemLayout`+`onMomentumScrollEnd` (`Banner.tsx:32,35-39`).
- [x] SearchBar: placeholder `"Cari di JoyMart..."` (`SearchBar.tsx:22`); field/input/btn/clear all 44px (`SearchBar.tsx:43-45,48`).
- [x] PromoKita grep in `app/` + `components/` (case-insensitive, incl. "promo kita"): zero matches.
- [x] Dead-button sweep: banner slides push routes (`Banner.tsx:41-48`), dots `go(i)`→`scrollToIndex` (`Banner.tsx:21-24,62-67`), home Keranjang/Akun wired + login-gated (`home.tsx:29-30,41,45`), SearchBar submit via button + `onSubmitEditing` (`SearchBar.tsx:9-12,26,34`), clear (`SearchBar.tsx:29`). All wired.
- [x] `npx tsc --noEmit` exit 0, zero errors. `npx expo export --platform web` exit 0; `dist/` removed; no expo/metro process left.
- [!] Minor: SearchBar magnifier glyphs are empty circle `View`s (`SearchBar.tsx:17,35,46`) — buttons labeled/wired, icon purely decorative. Banner dot hit area 28px (`Banner.tsx:85`), below 44px guideline (dots only).

## 16. Continuation fixes (2026-12-13)

- [x] **NativeTabs FAIL (§15) superseded**: `app/(tabs)/_layout.tsx` no longer uses `NativeTabs`. Plain `Tabs` + `SymbolView` with platform names (`{ios, android, web}`): house/home, bag/shopping_bag, tag/local_offer, person. All 4 names exist in `expo-symbols` Material map (`symbols.json`); web/Android file maps object `name` via `nameProp[Platform.OS==='android'?'android':'web']` (`SymbolView.js:13`). Labels always shown on adjacent tabs (Android `LABEL_VISIBILITY_AUTO` issue gone). Cart stays hidden (`href: null`, `_layout.tsx:63`).
- [x] **§8 line-items FAIL superseded**: `app/order-success.tsx:62-67` renders items (`name_snapshot ×qty` + line subtotal) from `getOrderItems`.
- [x] **§9 UTC bug fully fixed**: root-cause chain — `createOrder` return-select omitted `created_at_ms` (`api.ts:521`) and fallback `new Date(order.created_at)` parsed SQLite UTC text as local time. Fixed: return-select now includes `created_at_ms` (local-parse path unreachable for new orders); fallback appends `'Z'` (`api.ts:685`); `fmtTanggal` same UTC fix (`lib/format.ts:11`). Verified in `TZ=Asia/Jakarta`: legacy UTC text, fresh order → `diproses` (old code → `selesai` immediately). `orders.tsx`/`order/[id].tsx` both use `computeTrackingStatus`.
- [x] `npx tsc --noEmit` exit 0. `npx expo export --platform web` exit 0, `dist/` removed, no expo/metro process left.
- [ ] Owner browser re-check still queued: §8.items visible, §9 fresh-order status, §0–13 flows (needs laptop browser, exact `:8081` origin).

## 17. UI changes verification — CartFab / home header+search cleanup / promo compare price (automated, 2026-12-13, tester)

- [x] `npm audit` exit 0, **0 vulnerabilities** (`overrides.minimatch ^11.0.13`, `package.json:47-49`)
- [x] `npx tsc --noEmit` exit 0, zero errors
- [x] `npx expo export --platform web` exit 0, **943 modules** (`entry.js (943 modules)`); `dist/` removed; no expo/metro process left (only own bash line matched during run)
- [x] CartFab imported + mounted: `home.tsx:9` import, `:63` `<CartFab />`; `products.tsx:8` import, `:132` mount; `promo.tsx:6` import, `:47` mount
- [x] `home.tsx` no longer has Keranjang/Akun header icons: grep `iconBtn|cartIcon|avatar|Keranjang|Akun` → zero matches; header is brand row + SearchBar only (`home.tsx:28-36`)
- [x] SearchBar `withButton` prop (default `true`, `SearchBar.tsx:6`, gates button `:35-39`); `home.tsx:35` passes `withButton={false}`
- [x] ProductCard `showComparePrice` prop (default `false`, `ProductCard.tsx:7`, gates compare strikethrough `:24` + discount badge `:18-20`); `promo.tsx:43` passes `showComparePrice`; `home.tsx:60` and `products.tsx:128` pass no `showComparePrice`

## 18. CartFab Android-alignment verification (automated, 2026-12-13, tester)

- [x] `npm audit` exit 0, **0 vulnerabilities** (`package.json:7` `@expo/vector-icons ^15.0.2`, `package.json:49` `overrides.minimatch ^11.0.13`)
- [x] `npx tsc --noEmit` exit 0, zero errors
- [x] `npx expo export --platform web` exit 0, **1007 modules** (`Bundled ...entry.js (1007 modules)`); `dist/` removed; no expo/metro process left (only own bash grep line matched during run)
- [x] `components/CartFab.tsx`: `fab` style `CartFab.tsx:48-64` = `position:absolute`, `bottom:20`, `right:20`, `zIndex:999`, `elevation:8`, `width:56`, `height:56`, `borderRadius:16`, `backgroundColor:'#EE4D2D'`, `alignItems:'center'`, `justifyContent:'center'`; badge `top:-4`, `right:-4` (`CartFab.tsx:65-68`); icon `Ionicons` from `@expo/vector-icons` (`CartFab.tsx:3`), `name="cart-outline"` (`CartFab.tsx:39`); no `SymbolView` import, no `useSafeAreaInsets` in file
- [x] Root screens relative + CartFab last: `home.tsx:69` `screen:{flex:1, position:'relative'}`, `<CartFab />` last child of root `View` after FlatList `home.tsx:63`; `products.tsx:138` same root style, `<CartFab />` `products.tsx:132`; `promo.tsx:53` same root style, `<CartFab />` `promo.tsx:47`
- [x] `app/(tabs)/_layout.tsx`: `headerShown: false` (`_layout.tsx:29`); no `headerLeft`/`headerRight`/custom `header` component
- [x] `home.tsx` orange header: no Keranjang/Akun icon buttons — grep `iconBtn|cartIcon|avatar` in `home.tsx` = none (brand row + SearchBar only `home.tsx:28-36`); `SearchBar withButton={false}` (`home.tsx:35`)

## 19. SafeAreaView/StatusBar, CartFab in tab layout, unified discount (automated, 2026-12-13, tester)

- [x] `npm audit` exit 0, **0 vulnerabilities** (`found 0 vulnerabilities`)
- [x] `npx tsc --noEmit` exit 0, zero errors (no output)
- [x] `npx expo export --platform web` exit 0, **1007 modules** (`Web Bundled ...entry.js (1007 modules)`, 56 assets, 23 web bundles); `dist/` removed (`rm -rf dist`, verified absent); no expo/metro process left (`ps aux | grep -iE 'expo|metro'` → none)
- [x] SafeAreaView from `react-native-safe-area-context` as root (NOT `react-native`): `home.tsx:3` import, `:26` root `edges={['top','left','right']}`, close `:65`; `products.tsx:5`, `:66`, close `:136`; `promo.tsx:3`, `:25`, close `:51`; `profile.tsx:4`, `:55`, close `:96`. Grep `SafeAreaView.*from 'react-native'` in `app/ components/ src/ providers/` = none
- [x] StatusBar from `expo-status-bar`: `home.tsx:4` import, `:27` `style="light"`; `products.tsx:6`/`:67` dark; `promo.tsx:4`/`:26` dark; `profile.tsx:5`/`:56` dark (logged-out `:21` dark). No `backgroundColor` prop on any StatusBar (SDK58 correct); root paint via SafeAreaView inline override (wins over `styles.screen` `#f5f5f5`): home `home.tsx:26` `[styles.screen, {backgroundColor:'#EE4D2D'}]`, products `products.tsx:66` `#FFFFFF`, promo `promo.tsx:25` `#FFFFFF`, profile `profile.tsx:55` `#FFFFFF`
- [x] CartFab style `components/CartFab.tsx:47-64`: `bottom:85` (`:50`), `right:20` (`:51`), `width:56`/`height:56` (`:52-53`), `borderRadius:16` (`:54`), `zIndex:9999` (`:58`), `elevation:10` (`:59`); icon `Ionicons name="cart"` (`CartFab.tsx:3`, `:39`)
- [x] CartFab rendered ONLY in tab layout: `app/(tabs)/_layout.tsx:6` import, `:33` relative `View` (`flex:1, position:'relative'`), `:79` `</Tabs>`, `:80` `<CartFab hidden={hideFab} />`; grep `CartFab` in `home.tsx|products.tsx|promo.tsx` = none. Hide logic: `_layout.tsx:1` `useSegments`, `:28-30` `hideFab = route === 'cart' || route === 'profile'`; `CartFab.tsx:30` returns `null` when hidden (also when `!user || count===0`)
- [x] ProductCard unified discount: grep `showComparePrice` in `app/ components/` = 0. `ProductCard.tsx:10-13` `hasCompare = comparePrice != null && comparePrice > product.price`, `showDiscount = hasCompare && pct > 0`; badge gated by `showDiscount` (`:18-20`), strikethrough gated by `hasCompare` (`:24`, style `textDecorationLine:'line-through'` `:40`). Promo list filter same gate: `promo.tsx:18`
- [x] `profile.tsx`: SafeAreaView wraps ScrollView — root `:55` `edges={['top','left','right']}`, `ScrollView` `:57` inside, close `:95-96`; logged-out branch `:18-24` is fragment (no SafeAreaView) with `<StatusBar style="dark" />` `:21` + `EmptyState` `:22`

## 20. CartFab bottom 75 + products filter pill row + Modal sheet (automated, 2026-12-13, tester)

- [x] `npm audit` exit 0, **0 vulnerabilities** (`found 0 vulnerabilities`)
- [x] `npx tsc --noEmit` exit 0, zero errors (no output)
- [x] `npx expo export --platform web` exit 0, **1007 modules** (`Web Bundled ...entry.js (1007 modules)`, 56 assets, 23 web bundles); `dist/` removed (`rm -rf dist`, verified absent `ls: cannot access 'dist'`); no expo/metro process left (`ps aux | grep -iE 'expo|metro'` → none)
- [x] `components/CartFab.tsx`: `TouchableOpacity` import `:2`, usage `:33` (grep `Pressable` = 0), `activeOpacity={0.85}` `:38`; `fab` style `:49-65` = `position:'absolute'` `:50`, `bottom:75` `:51`, `right:16` `:52`, `width:56`/`height:56` `:53-54`, `borderRadius:16` `:55`, `backgroundColor:'#EE4D2D'` `:56`, `zIndex:9999` `:59`, `elevation:10` `:60`; icon `Ionicons name="cart"` `:40`; badge style `:66-79` with `top:-4` `:68`, `right:-4` `:69`; `hidden` prop `:8` + guard `if (hidden || !user || count === 0) return null` `:30`; `onPress={() => router.push('/(tabs)/cart')}` `:35`
- [x] `app/(tabs)/_layout.tsx`: wrapper `<View style={{ flex: 1 }}>` exactly `:33`; `</Tabs>` `:79` followed by `<CartFab hidden={hideFab} />` `:80`; hide logic: `useSegments` import `:1`, `segments` `:28`, `route = segments[segments.length - 1]` `:29`, `hideFab = route === 'cart' || route === 'profile'` `:30`; TabsScreens unchanged: home `:47-53`, products `:54-60`, promo `:61-67`, cart `href: null` `:68-71`, profile `:72-78`
- [x] Route file exists: `app/(tabs)/cart.tsx` (6215 bytes)
- [x] `app/(tabs)/products.tsx` filter pills + Modal sheet: grep `chip` = 0, grep `ScrollView|horizontal` = none (no horizontal chip rows / chip styles); ONE `filterRow` usage `:99` with style `:171` `{ flexDirection: 'row', gap: 8 }`; 2 pill `Pressable`s `:100` (category) + `:104` (sort), each with `Ionicons name="chevron-down"` `:102`/`:106`; labels: category `categoryLabel` `:75` (`Semua` when `categoryId===null`, else selected category `name`) rendered `:101`, sort `sortLabel = SORT_SHORT[sort]` `:76` rendered `:105` with short labels `SORT_SHORT` `:22-29` (`''→'Terbaru'`, name/price/rating/terjual); RN `Modal` import `:2`, `<Modal visible={sheet !== null} ...>` `:131` (`sheet` state `:38`), backdrop tap closes `:133` `<Pressable style={styles.backdrop} onPress={() => setSheet(null)} />`; sheet options: category `Semua`+categories `:137`, sort `SORTS` (6 entries `:14-21`) mapped `:146`; selected shows `checkmark` Ionicons `:142`/`:151` + orange `optionTextActive` `:141`/`:150` (style `:180` `color:'#EE4D2D'`, `fontWeight:'800'`); selecting sets state + closes sheet — category `setCategoryId(opt.id); setSheet(null)` `:140`, sort `setSort(s.key); setSheet(null)` `:149`; real-time via existing filter memo `:59-63` (deps `categoryId`/`sort`) → `getProducts(filter)` `:68` in effect deps `[filter]` `:73`

## 21. CartFab exact shadow/badge, Products title header + modal overlay 0.5, Home already-spec confirmations (automated, 2026-12-13, tester)

- [x] `npm audit` exit 0, **0 vulnerabilities** (`found 0 vulnerabilities`)
- [x] `npx tsc --noEmit` exit 0, zero errors (no output)
- [x] `npx expo export --platform web` exit 0, **1007 modules** (`Web Bundled ... entry.js (1007 modules)`); `dist/` removed (`rm -rf dist`, verified absent `ls: cannot access 'dist'`); no expo/metro process left (`ps aux | grep -iE 'expo|metro'` → none)
- [x] `components/CartFab.tsx` PASS: no SymbolView import (grep `SymbolView` in file = none; imports `:1-6`); `Ionicons name="cart" size={26} color="#FFFFFF"` `:40`; `hidden` guard `if (hidden || !user || count === 0) return null` `:30`; `TouchableOpacity` `:2,:33` `activeOpacity={0.85}` `:38`; fab style `:49-65` = `position:'absolute'` `:50`, `bottom:75` `:51`, `right:16` `:52`, `width:56`/`height:56` `:53-54`, `borderRadius:16` `:55`, `backgroundColor:'#EE4D2D'` `:56`, `justifyContent:'center'`/`alignItems:'center'` `:57-58`, `zIndex:9999` `:59`, `elevation:10` `:60`, `shadowColor:'#000'` `:61`, `shadowOpacity:0.3` `:62`, `shadowRadius:4` `:63`, `shadowOffset:{width:0,height:4}` `:64`; badge style `:66-79` = `position:'absolute'` `:67`, `top:-5` `:68`, `right:-5` `:69`, `backgroundColor:'#FFFFFF'` `:70`, `borderColor:'#EE4D2D'` `:71`, `borderWidth:2` `:72`, `borderRadius:12` `:73`, `minWidth:22` `:74`, `height:22` `:75`, centered `:77-78`; `onPress={() => router.push('/(tabs)/cart')}` `:35`; data logic intact: `useFocusEffect`+`getCart(user.id)`+`items.reduce((s,i)=>s+i.qty,0)` `:13-19`, 99+ cap `count > 99 ? '99+' : count` `:42`
- [x] `app/(tabs)/products.tsx` PASS: `pageTitle` Text "Produk" `:83` style `:168` (`fontSize:22, fontWeight:'800', color:'#000'`) + subtitle `:84` style `:169` (`fontSize:13, color:'#777'`) BEFORE search field JSX `:85-100` (field `View` `:85`); container `top` style `:167` `padding:16`; backdrop `rgba(0, 0, 0, 0.5)` `:179`; backdrop `Pressable` with close `:135` `onPress={() => setSheet(null)}`; Modal `:133`, pills `:102` (category) + `:106` (sort), `FlatList` `:121` intact
- [x] `app/(tabs)/home.tsx` confirm-only PASS (no change needed): header `:29-37` brand row + SearchBar only — grep `iconBtn|cartIcon|avatar|Keranjang|Akun` in `home.tsx` = none; `SearchBar withButton={false}` `:36`; `ProductCard` imported from `@/components/ProductCard` `:7`, same as promo (`promo.tsx:7`) and products (`products.tsx:10`); grep `showComparePrice` in `app/` + `components/` = 0
- [x] `components/ProductCard.tsx` PASS: badge top-left `badge` style `:36` (`position:'absolute', top:8, left:8`); strikethrough compare above red price: `hasCompare` gated compare `Text` `:24` before price `Text` `:25`, style `:40` `textDecorationLine:'line-through'`, price style `:41` `#EE4D2D`; gated `comparePrice != null && comparePrice > product.price` `:11` (uniform all tabs)

## 22. ProductCard long-press quick-action menu (automated, 2026-12-13, tester)

- [x] `npm audit` exit 0, **0 vulnerabilities** (`found 0 vulnerabilities`, `AUDIT_EXIT:0`); `package.json:16` `"expo-haptics": "~58.0.8"`
- [x] `npx tsc --noEmit` exit 0, zero errors (no output, `TSC_EXIT:0`)
- [x] `npx expo export --platform web` exit 0, **1010 modules** (`Web Bundled ... entry.js (1010 modules)`, 56 assets, 23 web bundles, `EXPORT_EXIT:0`); `dist/` removed (`ls: cannot access 'dist'`); no expo/metro process left (`ps aux | grep -iE 'expo|metro'` → none, exit 1)
- [x] Card `Pressable` PASS: `onLongPress={openMenu}` `ProductCard.tsx:85`, `delayLongPress={350}` `:86`; `onPress` still `router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })` `:84`
- [x] Haptics PASS: import `* as Haptics from 'expo-haptics'` `:5`; `openMenu` `:31-39` calls `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})` `:32`
- [x] Modal PASS: `<Modal visible={menuOpen} transparent animationType="fade" onRequestClose={closeMenu}>` `:101`; overlay `Pressable` sibling `:103` `onPress={closeMenu}` style `:158` `rgba(0, 0, 0, 0.75)` absolute-full; `centerWrap` sibling `:104` `pointerEvents="box-none"` (not a child of overlay, so action presses don't trigger overlay close); center preview `Animated.View` scale `:105`, spring `toValue: menuOpen ? 1.03 : 1` `:26` (`Animated.spring` `:25-27`)
- [x] Keranjang PASS: `Pressable` `:114` `Ionicons name="cart"` `:116`; handler `:41-54` guest `closeMenu()` + `router.push('/login')` `:42-45`, `addToCart(user.id, product.id, 1)` `:48`, `closeMenu()` `:49` + `showAlert('Berhasil', 'Berhasil ditambahkan ke keranjang')` `:50`
- [x] Favorit PASS: `Ionicons name={isFav ? 'heart' : 'heart-outline'}` `:122`; `isFav` from `getFavorites(user.id)` in `openMenu` `:34-36`, `toggleFavorite(user.id, product.id)` + `setIsFav(r)` `:63-64` with no `closeMenu()` (modal stays open) `:56-68`; guest `closeMenu()` + `/login` `:57-61`
- [x] Bagikan PASS: `Ionicons name="share-social-outline"` `:128`; handler `:70-73` `closeMenu()` `:71` first, then `Share.share({ message: \`${product.name} - ${fmtRp(product.price)} di JeyMart\` })` `:72`
- [x] Detail PASS: `Ionicons name="eye-outline"` `:134`; handler `:75-78` `closeMenu()` `:76` + `router.push({ pathname: '/product/[id]', ... })` `:77`
- [x] Action circles/labels PASS: `circle` style `width:52, height:52, borderRadius:26` `:166`; label `Text` below icon inside each `actionBtn` (`alignItems:'center', gap:6` `:165`) `:118,124,130,136`; all 4 `accessibilityRole="button"` + `accessibilityLabel` (Keranjang/Favorit/Bagikan/Detail) `:114,120,126,132`
- [x] No gesture-handler PASS: `grep -n "gesture-handler" components/ProductCard.tsx` → 0 matches (exit 1); card face intact: badge `:90-92` style `:150-151`, compare strikethrough `:96` style `:154`, price `:97` style `:155`, meta `★ rating | Terjual` `:98` style `:156`
