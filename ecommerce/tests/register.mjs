import { registerHooks } from 'node:module';
import path from 'node:path';

const cryptoStub = `
import { randomBytes, createHash } from 'node:crypto';
export const CryptoDigestAlgorithm = { SHA256: 'SHA-256' };
export async function getRandomBytesAsync(n) {
  return new Uint8Array(randomBytes(n));
}
export async function digestStringAsync(algorithm, data) {
  return createHash('sha256').update(data).digest('hex');
}
`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'expo-crypto') {
      return { url: 'virtual:expo-crypto', shortCircuit: true };
    }
    if (specifier === 'expo-sqlite') {
      return { url: 'virtual:expo-sqlite', shortCircuit: true };
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !path.extname(specifier)) {
      return nextResolve(specifier + '.ts', context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'virtual:expo-crypto') {
      return { format: 'module', source: cryptoStub, shortCircuit: true };
    }
    if (url === 'virtual:expo-sqlite') {
      return { format: 'module', source: 'export const openDatabaseAsync = async () => { throw new Error("not used in tests"); };', shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
