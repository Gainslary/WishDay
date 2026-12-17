"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { SafeUser } from "@/lib/auth";
import { useTheme, type ThemeMode } from "./theme-provider";

export interface SpaceInfo {
  id: string;
  name: string;
  inviteCode: string;
  anniversaryDate: string | null;
  loveDate: string | null;
}

export interface RegistrationStatus {
  hasUsers: boolean;
  canInitializeFirstUser: boolean;
  canJoinWithInvite: boolean;
  demoModeEnabled: boolean;
  requiresSetupKey: boolean;
}

interface AuthContextValue {
  loading: boolean;
  authenticated: boolean;
  user: SafeUser | null;
  partner: SafeUser | null;
  space: SpaceInfo | null;
  registrationStatus: RegistrationStatus | null;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  loading: true,
  authenticated: false,
  user: null,
  partner: null,
  space: null,
  registrationStatus: null,
  refreshSession: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [partner, setPartner] = useState<SafeUser | null>(null);
  const [space, setSpace] = useState<SpaceInfo | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus | null>(null);
  const { setTheme } = useTheme();

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) throw new Error("session fetch failed");
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      setUser(data.user ?? null);
      setPartner(data.partner ?? null);
      setSpace(data.space ?? null);
      setRegistrationStatus(data.registrationStatus ?? null);
      if (
        data.user?.themePreference &&
        ["light", "dark", "system"].includes(data.user.themePreference)
      ) {
        const localSaved =
          typeof window !== "undefined" ? localStorage.getItem("wishday_theme") : null;
        if (!localSaved) {
          setTheme(data.user.themePreference as ThemeMode);
        }
      }
    } catch {
      setAuthenticated(false);
      setUser(null);
      setPartner(null);
      setSpace(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setUser(null);
    setPartner(null);
    setSpace(null);
    await refreshSession();
  }, [refreshSession]);

  return (
    <AuthContext.Provider
      value={{
        loading,
        authenticated,
        user,
        partner,
        space,
        registrationStatus,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
