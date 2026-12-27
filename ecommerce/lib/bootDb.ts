import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { initDatabase } from '@/services/db';

export interface BootResult {
  mode: 'persistent' | 'memory';
  crossOriginIsolated: boolean;
  hasSharedArrayBuffer: boolean;
}

function diag(): { crossOriginIsolated: boolean; hasSharedArrayBuffer: boolean } {
  if (Platform.OS !== 'web') return { crossOriginIsolated: true, hasSharedArrayBuffer: true };
  const w = globalThis as unknown as Record<string, unknown>;
  return {
    crossOriginIsolated: Boolean(w.crossOriginIsolated),
    hasSharedArrayBuffer: typeof w.SharedArrayBuffer !== 'undefined',
  };
}

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function tryOpen(name: string): Promise<SQLite.SQLiteDatabase> {
  const db = await withTimeout(SQLite.openDatabaseAsync(name), 12000, `open ${name}`);
  await withTimeout(db.getFirstAsync("SELECT 1 as ok"), 8000, `probe ${name}`);
  return db;
}

/**
 * Boot strategy:
 * 1. persistent OPFS db (normal demo path)
 * 2. if OPFS open fails (locked handle / two tabs / browser limits),
 *    fall back to in-memory so the demo still runs; data resets on reload.
 */
export async function bootDatabase(): Promise<BootResult> {
  const d = diag();

  if (Platform.OS !== 'web') {
    const db = await tryOpen('ecommerce.db');
    await initDatabase(db);
    return { mode: 'persistent', ...d };
  }

  if (!d.crossOriginIsolated || !d.hasSharedArrayBuffer) {
    // Headers missing: dev server not sending COOP/COEP, or file:// / wrong host.
    // OPFS sync handles will fail; go straight to memory + tell the user in the UI.
    const db = await tryOpen(':memory:');
    await initDatabase(db);
    return { mode: 'memory', ...d };
  }

  try {
    const db = await tryOpen('ecommerce.db');
    await initDatabase(db);
    return { mode: 'persistent', ...d };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('[bootDb] persistent open failed, falling back to memory:', msg);
    const db = await tryOpen(':memory:');
    await initDatabase(db);
    return { mode: 'memory', ...d };
  }
}
