import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';
import Home from './pages/Home';
import LocationDetails from './pages/LocationDetails';
import TravelTimeline from './pages/TravelTimeline';
import MyTravels from './pages/MyTravels';
import Premium from './pages/Premium';
import PaymentHistory from './pages/PaymentHistory';
import Memories from './pages/Memories';
import MemoryTimeline from './pages/MemoryTimeline';
import MemoryMap from './pages/MemoryMap';
import MemoryInsights from './pages/MemoryInsights';
import MemoryAssistant from './pages/MemoryAssistant';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import About from './pages/About';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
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
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
