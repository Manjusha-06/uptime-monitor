import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api, { setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('uptime-token'));
  const [user, setUser] = useState(null);

  const logout = () => {
    localStorage.removeItem('uptime-token');
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(() => {});
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    let active = true;
    api.get('/api/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) logout();
      });
    return () => {
      active = false;
    };
  }, [token]);

  const login = ({ user: nextUser, token: nextToken }) => {
    localStorage.setItem('uptime-token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
  };

  const value = useMemo(
    () => ({ user, token, login, logout, ready: !token || Boolean(user) }),
    [user, token]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
