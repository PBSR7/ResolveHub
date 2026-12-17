import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { request } from '../services/api';
const Context = createContext(null);
const KEY = 'resolvehub.session';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [sessionError, setSessionError] = useState('');
  const logout = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
    setSessionError('');
  }, []);
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    request('/auth/me', { token, signal: controller.signal })
      .then((data) => {
        setUser(data.user);
        setSessionError('');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) logout();
        else setSessionError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token, logout]);

  const authenticate = useCallback(async (mode, values) => {
    const data = await request(`/auth/${mode}`, { method: 'POST', body: values });
    sessionStorage.setItem(KEY, data.token);
    setUser(data.user);
    setToken(data.token);
    setLoading(false);
    setSessionError('');
  }, []);
  const api = useCallback(
    async (path, options = {}) => {
      try {
        return await request(path, { ...options, token });
      } catch (error) {
        if (error.status === 401) logout();
        throw error;
      }
    },
    [token, logout],
  );
  // Stable context value: consumers only re-render when auth state actually changes.
  const value = useMemo(
    () => ({ user, loading, sessionError, authenticate, logout, api }),
    [user, loading, sessionError, authenticate, logout, api],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useAuth = () => useContext(Context);
