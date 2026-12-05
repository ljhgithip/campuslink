import * as db from '../data/db';
import type { Favorite, Product } from '../types';

const genId = () =>
  `fav-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function getFavorites(userId: string): Favorite[] {
  return db
    .getCollection<Favorite>('favorites')
    .filter((item) => item.userId === userId)
    .sort((a, b) => b.ts - a.ts);
}

export function getFavoriteProducts(userId: string, products: Product[]): Product[] {
  const ids = new Set(getFavorites(userId).map((item) => item.productId));
  return products.filter((product) => ids.has(product.id));
}

export function isFavorited(userId: string, productId: string): boolean {
  return db
    .getCollection<Favorite>('favorites')
    .some((item) => item.userId === userId && item.productId === productId);
}

/** 切换收藏状态，返回切换后是否已收藏 */
export function toggleFavorite(userId: string, productId: string): boolean {
  const all = db.getCollection<Favorite>('favorites');
  const exists = all.some(
    (item) => item.userId === userId && item.productId === productId,
  );

  if (exists) {
    db.saveCollection<Favorite>(
      'favorites',
      all.filter((item) => !(item.userId === userId && item.productId === productId)),
    );
  } else {
    db.saveCollection<Favorite>('favorites', [
      { id: genId(), userId, productId, ts: Date.now() },
      ...all,
    ]);
  }

  db.loadAll();
  return !exists;
}
