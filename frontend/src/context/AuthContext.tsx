import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { APP_DEFAULTS, GAS_API_URL } from '../config/appConfig';
import {
  api,
  clearStoredToken,
  getStoredToken,
  setStoredToken
} from '../services/apiClient';
import { PublicConfig, UserProfile } from '../types/marketplace';

interface AuthContextValue {
  user: UserProfile | null;
  publicConfig: PublicConfig;
  authLoading: boolean;
  configError: string;
  isRenter: boolean;
  isHost: boolean;
  isAdminOrOps: boolean;
  isSuperAdmin: boolean;
  setAuthenticatedSession: (token: string, profile: UserProfile) => void;
  refreshProfile: () => Promise<void>;
  refreshConfig: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [publicConfig, setPublicConfig] = useState<PublicConfig>(APP_DEFAULTS);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [configError, setConfigError] = useState<string>('');

  const refreshConfig = useCallback(async () => {
    if (!GAS_API_URL) {
      setConfigError(
        'Backend URL not configured (VITE_GAS_API_URL). Public preview defaults are displayed.'
      );
      return;
    }
    try {
      const cfg = await api.public.getConfig();
      setPublicConfig(cfg);
      setConfigError('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not load marketplace configuration.';
      setConfigError(message);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token || !GAS_API_URL) {
      setUser(null);
      return;
    }
    try {
      const profile = await api.user.getProfile();
      setUser(profile);
    } catch {
      clearStoredToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      await Promise.all([refreshConfig(), refreshProfile()]);
      if (active) setAuthLoading(false);
    };
    init();
    return () => {
      active = false;
    };
  }, [refreshConfig, refreshProfile]);

  const setAuthenticatedSession = useCallback((token: string, profile: UserProfile) => {
    setStoredToken(token);
    setUser(profile);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken() && GAS_API_URL) {
        await api.auth.logout();
      }
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      clearStoredToken();
      setUser(null);
    }
  }, []);

  const role = user?.role;
  const isRenter = role === 'RENTER' || role === 'BOTH' || role === 'ADMIN';
  const isHost = role === 'HOST' || role === 'BOTH' || role === 'ADMIN';
  const isAdminOrOps = role === 'ADMIN' || role === 'OPS';
  const isSuperAdmin = role === 'ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user,
        publicConfig,
        authLoading,
        configError,
        isRenter,
        isHost,
        isAdminOrOps,
        isSuperAdmin,
        setAuthenticatedSession,
        refreshProfile,
        refreshConfig,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
