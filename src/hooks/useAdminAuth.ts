import { useState, useEffect, useCallback } from 'react';
import { SITE_CONFIG } from '@/core/config/site';

const TOKEN_KEY = SITE_CONFIG.adminTokenStorageKey;
const LEGACY_TOKEN_KEY = SITE_CONFIG.legacyAdminTokenStorageKey;

export function getStoredAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  const current = localStorage.getItem(TOKEN_KEY);
  if (current) return current;
  const legacy = localStorage.getItem(LEGACY_TOKEN_KEY);
  if (legacy) {
    localStorage.setItem(TOKEN_KEY, legacy);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    return legacy;
  }
  return null;
}

export function useAdminAuth() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const stored = getStoredAdminToken();
    if (stored) {
      setToken(stored);
    }
  }, []);

  const verifyToken = useCallback(async () => {
    if (!token) {
      setIsAdmin(false);
      return;
    }
    try {
      const res = await fetch('/api/v1/auth/verify', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.isAdmin) {
          setIsAdmin(true);
        } else {
          setIsAdmin(false);
          if (typeof window !== 'undefined') {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(LEGACY_TOKEN_KEY);
          }
          setToken(null);
        }
      }
    } catch {
      setIsAdmin(false);
    }
  }, [token]);

  useEffect(() => {
    verifyToken();
  }, [verifyToken]);

  const handleLogin = async (password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(TOKEN_KEY, data.token);
          localStorage.removeItem(LEGACY_TOKEN_KEY);
        }
        setToken(data.token);
        setIsAdmin(true);
        return true;
      }
      throw new Error(data.error || 'Incorrect admin password');
    } catch (err: any) {
      throw err;
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        console.error('Logout error:', err);
      }
    }
    setIsAdmin(false);
    setToken(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    }
  };

  return {
    isAdmin,
    token,
    handleLogin,
    handleLogout,
    verifyToken,
  };
}
