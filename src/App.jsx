import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import LocationDetails from './pages/LocationDetails';
import TravelTimeline from './pages/TravelTimeline';
import Premium from './pages/Premium';
import PaymentHistory from './pages/PaymentHistory';
import Memories from './pages/Memories';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/timeline" element={<TravelTimeline />} />
        {/* TEMPORARY: This route uses generic navigation state for now. 
            When MongoDB is added, this should be updated to /location/:locationId */}
        <Route path="/location/details" element={<LocationDetails />} />
        <Route path="/premium" element={<Premium />} />
        <Route path="/payment-history" element={<PaymentHistory />} />
        <Route path="/memories" element={<Memories />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
