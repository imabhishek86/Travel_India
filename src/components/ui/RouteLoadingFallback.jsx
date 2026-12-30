import React from 'react';

const RouteLoadingFallback = ({ label = 'Loading page...' }) => (
  <div
    className="flex-grow flex items-center justify-center min-h-[55vh] bg-[#F8F6F1] text-[#292521] px-4"
    role="status"
    aria-live="polite"
  >
    <div className="flex flex-col items-center gap-3 text-center">
      <span
        className="w-8 h-8 rounded-full border-2 border-[#E9E3D9] border-t-[#D93608] animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-stone-600">{label}</p>
    </div>
  </div>
);

export default RouteLoadingFallback;
