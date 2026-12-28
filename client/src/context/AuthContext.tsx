import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  removeJobBookmark,
  saveJobBookmark,
} from '@/api/client';
import type { AuthUser } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  savedJobIds: Set<string>;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (fullName: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  toggleSavedJob: (jobId: string) => Promise<'saved' | 'removed' | 'auth_required'>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const current = await fetchCurrentUser();
      setUser(current);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await loginUser({ email, password });
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const created = await registerUser({ fullName, email, password });
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  const savedJobIds = useMemo(() => new Set(user?.savedJobIds ?? []), [user?.savedJobIds]);

  const toggleSavedJob = useCallback(
    async (jobId: string): Promise<'saved' | 'removed' | 'auth_required'> => {
      if (!user || user.principalType !== 'user') {
        return 'auth_required';
      }

      if (savedJobIds.has(jobId)) {
        await removeJobBookmark(jobId);
        setUser((prev) =>
          prev
            ? { ...prev, savedJobIds: prev.savedJobIds.filter((id) => id !== jobId) }
            : prev
        );
        return 'removed';
      }

      await saveJobBookmark({ jobId });
      setUser((prev) =>
        prev
          ? { ...prev, savedJobIds: Array.from(new Set([...prev.savedJobIds, jobId])) }
          : prev
      );
      return 'saved';
    },
    [user, savedJobIds]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      savedJobIds,
      refreshUser,
      login,
      register,
      logout,
      toggleSavedJob,
    }),
    [user, loading, savedJobIds, refreshUser, login, register, logout, toggleSavedJob]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
