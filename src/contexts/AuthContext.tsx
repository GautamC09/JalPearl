import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { getCurrentAuth, signOutCurrentUser } from "../lib/auth.functions";

export interface AuthUser {
  id: string;
  email: string | null;
  userMetadata: Record<string, unknown>;
}

interface AuthContextType {
  user: AuthUser | null;
  session: { user: AuthUser } | null;
  loading: boolean;
  authUnavailable: boolean;
  signOut: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  authUnavailable: false,
  signOut: async () => {},
  refreshAuth: async () => {},
  isAdmin: false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authUnavailable, setAuthUnavailable] = useState(false);
  const authRequestId = useRef(0);
  const signingOut = useRef(false);

  const refreshAuth = useCallback(async () => {
    if (signingOut.current) return;
    const requestId = ++authRequestId.current;
    try {
      const auth = await getCurrentAuth();
      if (requestId !== authRequestId.current) return;
      setUser(auth ? { id: auth.id, email: auth.email, userMetadata: auth.userMetadata } : null);
      setIsAdmin(auth?.isAdmin ?? false);
      setAuthUnavailable(false);
    } catch {
      if (requestId === authRequestId.current) {
        setAuthUnavailable(true);
      }
    } finally {
      if (requestId === authRequestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
    const onFocus = () => void refreshAuth();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshAuth]);

  const signOut = async () => {
    signingOut.current = true;
    authRequestId.current += 1;
    try {
      const { error } = await signOutCurrentUser();
      if (error) throw new Error("Sign out failed.");
      setUser(null);
      setIsAdmin(false);
      setAuthUnavailable(false);
    } finally {
      signingOut.current = false;
    }
  };

  const session = user ? { user } : null;

  return (
    <AuthContext.Provider
      value={{ user, session, loading, authUnavailable, signOut, refreshAuth, isAdmin }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
