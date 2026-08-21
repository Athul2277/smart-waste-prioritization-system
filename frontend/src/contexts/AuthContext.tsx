/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser, UserRole } from '../types';
import { authService } from '../services/api';
import { clearToken, getToken } from '../utils/storage';

interface AuthContextValue {
  user: AuthUser | null;
  role: UserRole | null;
  loading: boolean;
  login: (user: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // True while we're verifying an existing token against the backend on
  // load. Previously this state didn't exist at all -- the app just
  // fabricated a hardcoded { role: 'citizen' } user out of thin air
  // whenever a token was present, which silently broke every staff
  // session on refresh (the real role from the JWT was never read).
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hydrate = () => {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      authService
        .me()
        .then((data) => {
          setUser({ id: data.id, email: data.email, role: data.role as UserRole, fullName: data.full_name });
        })
        .catch(() => {
          // Token expired/invalid -- clear it rather than keep a broken session.
          clearToken();
          setUser(null);
        })
        .finally(() => setLoading(false));
    };
    hydrate();
  }, []);

  const login = (nextUser: AuthUser) => setUser(nextUser);
  const logout = () => {
    clearToken();
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      loading,
      login,
      logout,
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

export { AuthProvider, useAuth };
