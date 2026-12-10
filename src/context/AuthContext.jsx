import React, { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './authContextInstance';
import { authApi, setInMemoryCsrfToken } from '../services/api';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (signal) => {
    try {
      const response = await authApi.me(signal);
      const authenticatedUser = response?.data?.user || null;
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (error) {
      if (error && error.code === 'REQUEST_ABORTED') {
        return null;
      }
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    authApi
      .me(controller.signal)
      .then((response) => {
        if (!isMounted) return;
        setUser(response?.data?.user || null);
      })
      .catch((error) => {
        if (!isMounted || (error && error.code === 'REQUEST_ABORTED')) return;
        setUser(null);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, []);

  const register = useCallback(async ({ name, email, password, profileImage }) => {
    const response = await authApi.register({ name, email, password, profileImage });
    const createdUser = response?.data?.user || null;
    setUser(createdUser);
    return createdUser;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const response = await authApi.login({ email, password });
    const loggedInUser = response?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear client session state even if backend is temporarily unreachable
      setInMemoryCsrfToken('');
    } finally {
      setUser(null);
    }
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    register,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
