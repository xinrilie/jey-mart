import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getCurrentUser, loginUser, logoutUser } from '@/services/api';
import { getSessionToken } from '@/lib/session';
import type { User } from '@/services/types';

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const token = await getSessionToken();
    if (!token) {
      setUser(null);
      setReady(true);
      return;
    }
    const current = await getCurrentUser();
    const activeToken = await getSessionToken();
    if (activeToken === token || (!activeToken && !current)) {
      setUser(current);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const restore = () => {
      refresh().catch(() => {
        if (!active) return;
        setReady(true);
        retry = setTimeout(restore, 5000);
      });
    };
    restore();
    return () => {
      active = false;
      clearTimeout(retry);
    };
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const found = await loginUser(email.trim(), password);
    if (!found) throw new Error('Email atau kata sandi salah');
    setUser(found);
    setReady(true);
    return found;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, ready, login, logout, refresh }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
