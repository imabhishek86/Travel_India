import React, { useState, useEffect, useCallback } from 'react';
import { AuthContext } from './authContextInstance';
import { authApi, setInMemoryCsrfToken } from '../services/api';
import { clearCloudMemories } from '../utils/cloudMemoryStore';
import { clearMigrationCheckpoints } from '../utils/legacyMigration';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (signal) => {
    try {
      const response = await authApi.me(signal);
      const authenticatedUser = response?.data?.user || null;
      if (!authenticatedUser) {
        clearCloudMemories();
        clearMigrationCheckpoints();
      }
      setUser(authenticatedUser);
      return authenticatedUser;
    } catch (error) {
      if (error && error.code === 'REQUEST_ABORTED') {
        return null;
      }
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

    const handleAuthExpired = () => {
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
    setUser(createdUser);
    return createdUser;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    clearCloudMemories();
    clearMigrationCheckpoints();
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
      clearCloudMemories();
      clearMigrationCheckpoints();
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
