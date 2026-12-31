'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthenticatedUserDto, MeResponse } from '@sentinel/contracts';
import { ApiError, apiRequest, setCachedCsrfToken } from '../lib/api-client';

interface AuthContextValue {
  user: AuthenticatedUserDto | null;
  loading: boolean;
  refreshUser: () => Promise<AuthenticatedUserDto | null>;
  applyLogin: (user: AuthenticatedUserDto, csrfToken: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUserDto | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthenticatedUserDto | null> => {
    try {
      const data = await apiRequest<MeResponse>('/auth/me');
      setUser(data.user);
      return data.user;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        setCachedCsrfToken(null);
        return null;
      }
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const applyLogin = useCallback((nextUser: AuthenticatedUserDto, csrfToken: string) => {
    setCachedCsrfToken(csrfToken);
    setUser(nextUser);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setCachedCsrfToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, applyLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
