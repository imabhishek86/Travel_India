import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AuthContext } from './authContextInstance';
import { authApi, setInMemoryCsrfToken, resetAuthExpiredBroadcast } from '../services/api';
import { clearCloudMemories } from '../utils/cloudMemoryStore';
import { clearMigrationCheckpoints } from '../utils/legacyMigration';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const isAuthenticatedRef = useRef(false);

  useEffect(() => {
    isAuthenticatedRef.current = Boolean(user);
  }, [user]);

  const refreshUser = useCallback(async (signal) => {
    try {
      const response = await authApi.me(signal);
      const authenticatedUser = response?.data?.user || null;
      if (!authenticatedUser) {
        clearCloudMemories();
        clearMigrationCheckpoints();
      }
      isAuthenticatedRef.current = Boolean(authenticatedUser);
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (error) {
      if (error && error.code === 'REQUEST_ABORTED') {
        return null;
      }
      isAuthenticatedRef.current = false;
      clearCloudMemories();
      clearMigrationCheckpoints();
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
        const resolvedUser = response?.data?.user || null;
        isAuthenticatedRef.current = Boolean(resolvedUser);
        setUser(resolvedUser);
      })
      .catch((error) => {
        if (!isMounted || (error && error.code === 'REQUEST_ABORTED')) return;
        isAuthenticatedRef.current = false;
        setUser(null);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    const handleAuthExpired = () => {
      if (!isAuthenticatedRef.current) {
        return;
      }
      isAuthenticatedRef.current = false;
      setInMemoryCsrfToken('');
      clearCloudMemories();
      clearMigrationCheckpoints();
      setUser(null);
    };

    window.addEventListener('travelmap-auth-expired', handleAuthExpired);

    return () => {
      isMounted = false;
      controller.abort();
      window.removeEventListener('travelmap-auth-expired', handleAuthExpired);
    };
  }, []);

  const register = useCallback(async ({ fullName, name, email, password, confirmPassword, profileImage }) => {
    resetAuthExpiredBroadcast();
    clearCloudMemories();
    clearMigrationCheckpoints();
    const response = await authApi.register({
      fullName,
      name,
      email,
      password,
      confirmPassword,
      profileImage,
    });
    const createdUser = response?.data?.user || null;
    isAuthenticatedRef.current = Boolean(createdUser);
    setUser(createdUser);
    return createdUser;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    resetAuthExpiredBroadcast();
    clearCloudMemories();
    clearMigrationCheckpoints();
    const response = await authApi.login({ email, password });
    const loggedInUser = response?.data?.user || null;
    isAuthenticatedRef.current = Boolean(loggedInUser);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear client session state even if backend is temporarily unreachable
      setInMemoryCsrfToken('');
      resetAuthExpiredBroadcast();
    } finally {
      isAuthenticatedRef.current = false;
      clearCloudMemories();
      clearMigrationCheckpoints();
      setUser(null);
    }
  }, []);

  const isAuthenticated = Boolean(user);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated,
      isLoading,
      register,
      login,
      logout,
      refreshUser,
    }),
    [user, isAuthenticated, isLoading, register, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
