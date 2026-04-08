import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User } from '../types';
import { apiMe, clearTokens, setTokens, getToken, apiLogout } from '../api';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (access: string, refresh: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  user: null, loading: true, login: async () => {}, logout: async () => {},
});

export const useAuth = () => useContext(Ctx);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser]     = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Inside AuthProvider
const loadMe = useCallback(async () => {
  if (!getToken()) { setLoading(false); return; }
  try { 
    const me = await apiMe();
    setUser(me);
    localStorage.setItem('sv_user', JSON.stringify(me)); // <-- ADD THIS
  }
  catch { 
    clearTokens(); 
    setUser(null); 
    localStorage.removeItem('sv_user'); // <-- ADD THIS
  }
  setLoading(false);
}, []);

const login = async (access: string, refresh: string) => {
  setLoading(true); // 1. Start loading when login starts
  try {
    setTokens(access, refresh);
    const me = await apiMe();
    setUser(me);
    localStorage.setItem('sv_user', JSON.stringify(me));
  } catch (error) {
    console.error("Login fetch user failed:", error);
    clearTokens();
    setUser(null);
  } finally {
    setLoading(false); // 2. CRITICAL: Stop loading so the app renders!
  }
};

  const logout = async () => {
    try { await apiLogout(); } catch {}
    clearTokens();
    setUser(null);
  };

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
};
