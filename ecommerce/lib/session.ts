import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_USER_KEY = 'ecommerce.session.userId';
const SESSION_TOKEN_KEY = 'ecommerce.session.token';

export async function getSessionUserId(): Promise<number | null> {
  const value = await AsyncStorage.getItem(SESSION_USER_KEY);
  if (!value) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export async function setSessionUserId(id: number | null): Promise<void> {
  if (id === null) {
    await AsyncStorage.removeItem(SESSION_USER_KEY);
  } else {
    await AsyncStorage.setItem(SESSION_USER_KEY, String(id));
  }
}

export async function getSessionToken(): Promise<string | null> {
  return AsyncStorage.getItem(SESSION_TOKEN_KEY);
}

export async function setSessionToken(token: string | null): Promise<void> {
  if (!token) {
    await AsyncStorage.removeItem(SESSION_TOKEN_KEY);
  } else {
    await AsyncStorage.setItem(SESSION_TOKEN_KEY, token);
  }
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(SESSION_USER_KEY),
    AsyncStorage.removeItem(SESSION_TOKEN_KEY),
  ]);
}
