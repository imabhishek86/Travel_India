import React, { Suspense } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Header from '../Header';
import Footer from '../Footer';
import RouteLoadingFallback from '../ui/RouteLoadingFallback';
import RouteErrorBoundary from '../ui/RouteErrorBoundary';

const MainLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="flex flex-col min-h-screen bg-[#F8F6F1] text-[#292521]">
      <Header />
      <div className="flex-grow flex flex-col">
        <RouteErrorBoundary
          resetKey={location.pathname}
          onReturnHome={() => navigate('/')}
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            <Outlet />
          </Suspense>
        </RouteErrorBoundary>
      </div>
      <Footer />
    </div>
  );
};

export default MainLayout;
