import { useEffect, useState } from 'react';
import { api } from '../../../shared/lib/api';
import type { AuthUser } from '../../../entities/user/user';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const authData = await api.post<{ accessToken: string; user: AuthUser }>('/auth/login', { email, password });
    localStorage.setItem('auth_token', authData.accessToken);
    setUser(authData.user);
    return authData.user;
  };

  const register = async (
    email: string,
    password: string,
    displayName: string,
  ): Promise<AuthUser> => {
    const authData = await api.post<{ accessToken: string; user: AuthUser }>('/auth/register', { email, password, displayName });
    localStorage.setItem('auth_token', authData.accessToken);
    setUser(authData.user);
    return authData.user;
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    setUser(null);
  };

  useEffect(() => {
    const checkAuth = async () => {
      if (localStorage.getItem('auth_token')) {
        try {
          const me = await api.get<AuthUser>('/auth/me');
          setUser(me);
        } catch {
          localStorage.removeItem('auth_token');
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  return { user, loading, login, register, logout };
}