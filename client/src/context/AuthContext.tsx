import { useQueryClient } from '@tanstack/react-query';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '@/context/ToastContext';
import { ApiError, api, setSignedOutHandler } from '@/services/api';
import type { User } from '@/types';

interface AuthValue {
  user: User | null;
  /** True until we know whether there is a session. */
  loading: boolean;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
  /** Clears local state after the server has already ended the session. */
  forget: () => void;
}
const AuthContext = createContext<AuthValue | null>(null);
/** The session itself is in HttpOnly cookies. This only saves visitors a pointless request. */
const HINT = 'iq:session';
/** The server adds one of these when it sends someone back from Google with a session. */
const FROM_GOOGLE = ['#google', '#google-linked'];
const cameFromGoogle = () => FROM_GOOGLE.includes(window.location.hash);
const hasSession = () => localStorage.getItem(HINT) === '1' || cameFromGoogle();

export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient();
  const toast = useToast();
  const [user, setState] = useState<User | null>(null);
  const [loading, setLoading] = useState(hasSession);

  const setUser = useCallback((next: User) => {
    localStorage.setItem(HINT, '1');
    setState(next);
  }, []);
  const forget = useCallback(() => {
    localStorage.removeItem(HINT);
    setState(null);
    queries.clear();
  }, [queries]);
  const signOut = useCallback(async () => {
    await api.auth.logout();
    forget();
  }, [forget]);

  useEffect(() => {
    setSignedOutHandler(forget);
    if (!hasSession()) return;
    if (cameFromGoogle()) {
      localStorage.setItem(HINT, '1');
      if (window.location.hash === '#google-linked') toast.success('Your account now uses Google. The old password no longer works.');
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    let retry: ReturnType<typeof setTimeout>;
    const load = () =>
      api.auth.me().then(
        (r) => {
          setState(r.user);
          setLoading(false);
        },
        (e: unknown) => {
          // A sleeping or unreachable server is not a sign-out: keep trying.
          if (e instanceof ApiError && e.status !== 401) retry = setTimeout(load, 3000);
          else setLoading(false);
        },
      );
    void load();
    return () => clearTimeout(retry);
  }, [forget, toast]);

  const value = useMemo(() => ({ user, loading, setUser, signOut, forget }), [user, loading, setUser, signOut, forget]);
  return <AuthContext value={value}>{children}</AuthContext>;
}
export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth needs AuthProvider');
  return value;
}
/** For pages behind RequireAuth, where a user is guaranteed. */
export const useUser = () => useAuth().user!;
