// Static map of image keys to local assets
// Requires must be literal for Metro bundler to bundle assets

export const productImages: Record<string, number> = {
  p01: require('../assets/products/p01.jpg'),
  p02: require('../assets/products/p02.jpg'),
  p03: require('../assets/products/p03.jpg'),
  p04: require('../assets/products/p04.jpg'),
  p05: require('../assets/products/p05.jpg'),
  p06: require('../assets/products/p06.jpg'),
  p07: require('../assets/products/p07.jpg'),
  p08: require('../assets/products/p08.jpg'),
  p09: require('../assets/products/p09.jpg'),
  p10: require('../assets/products/p10.jpg'),
  p11: require('../assets/products/p11.jpg'),
  p12: require('../assets/products/p12.jpg'),
  p13: require('../assets/products/p13.jpg'),
  p14: require('../assets/products/p14.jpg'),
  p15: require('../assets/products/p15.jpg'),
  p16: require('../assets/products/p16.jpg'),
  banner: require('../assets/products/banner.jpg'),
};

/** Resolve product image from dynamic URL when available, falling back to bundled local assets. */
export function getProductImageSource(imageKey: string, imageUrl?: string | null): number | { uri: string } {
  if (imageUrl && imageUrl.trim().length > 0) {
    return { uri: imageUrl.trim() };
  }
  return productImages[imageKey] ?? productImages.p01;
}
