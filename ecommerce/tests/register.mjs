import { registerHooks } from 'node:module';

const platform = "export const Platform = { OS: 'web' };";
const storage = `
const items = new Map();
export default {
  async getItem(key) { return items.get(key) ?? null; },
  async setItem(key, value) { items.set(key, value); },
  async removeItem(key) { items.delete(key); },
};
`;
const modules = new Map([
  ['react-native', { url: 'virtual:platform', source: platform }],
  ['@react-native-async-storage/async-storage', { url: 'virtual:storage', source: storage }],
]);

registerHooks({
  resolve(specifier, context, nextResolve) {
    const module = modules.get(specifier);
    if (module) return { url: module.url, shortCircuit: true };
    if (specifier === '@/lib/session') {
      return nextResolve(new URL('../lib/session.ts', import.meta.url).href, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    for (const module of modules.values()) {
      if (url === module.url) {
        return { format: 'module', source: module.source, shortCircuit: true };
      }
    }
    return nextLoad(url, context);
  },
});
