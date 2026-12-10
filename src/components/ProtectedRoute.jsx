import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className="flex-grow flex items-center justify-center px-4 py-16">
        <div
          role="status"
          aria-live="polite"
          className="bg-white border border-[#E9E3D9] rounded-2xl px-6 py-5 shadow-2xs flex items-center gap-3 text-sm text-stone-600"
        >
          <span
            className="w-4 h-4 rounded-full border-2 border-[#D93608] border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <span>Checking your session...</span>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
};

export default ProtectedRoute;
