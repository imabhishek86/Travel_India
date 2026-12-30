import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import RouteLoadingFallback from './components/ui/RouteLoadingFallback';
import RouteErrorBoundary from './components/ui/RouteErrorBoundary';
import Home from './pages/Home';

const lazyRoute = (importer) =>
  lazy(() =>
    importer().catch((err) => {
      // Retry once for transient network glitches before surfacing to ErrorBoundary
      return new Promise((resolve) => setTimeout(resolve, 250))
        .then(() => importer())
        .catch(() => {
          throw err;
        });
    })
  );

const LocationDetails = lazyRoute(() => import('./pages/LocationDetails'));
const TravelTimeline = lazyRoute(() => import('./pages/TravelTimeline'));
const MyTravels = lazyRoute(() => import('./pages/MyTravels'));
const Premium = lazyRoute(() => import('./pages/Premium'));
const PaymentHistory = lazyRoute(() => import('./pages/PaymentHistory'));
const Memories = lazyRoute(() => import('./pages/Memories'));
const MemoryTimeline = lazyRoute(() => import('./pages/MemoryTimeline'));
const MemoryMap = lazyRoute(() => import('./pages/MemoryMap'));
const MemoryInsights = lazyRoute(() => import('./pages/MemoryInsights'));
const MemoryAssistant = lazyRoute(() => import('./pages/MemoryAssistant'));
const Login = lazyRoute(() => import('./pages/Login'));
const Register = lazyRoute(() => import('./pages/Register'));
const Profile = lazyRoute(() => import('./pages/Profile'));
const About = lazyRoute(() => import('./pages/About'));

const AppRoutes = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <RouteErrorBoundary
      resetKey={location.pathname}
      onReturnHome={() => navigate('/')}
    >
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Main Application Routes with Centralized Header & Footer */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/timeline" element={<TravelTimeline />} />
            <Route path="/my-travels" element={<MyTravels />} />
            {/* TEMPORARY: This route uses generic navigation state for now. 
                When MongoDB is added, this should be updated to /location/:locationId */}
            <Route path="/location/details" element={<LocationDetails />} />
            <Route path="/premium" element={<Premium />} />
            <Route path="/payment-history" element={<PaymentHistory />} />
            <Route path="/memories" element={<Memories />} />
            <Route path="/memory-timeline" element={<MemoryTimeline />} />
            <Route path="/memory-map" element={<MemoryMap />} />
            <Route path="/memory-insights" element={<MemoryInsights />} />
            <Route path="/memory-assistant" element={<MemoryAssistant />} />
            <Route path="/about" element={<About />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Authentication Routes with Minimal Auth Layout */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
