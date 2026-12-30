import React, { useState, useRef, useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

const SearchLocation = ({ setSelectedLocation, setShowLocationCard, onLocationFound }) => {
  const map = useMap();
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const containerRef = useRef(null);
  const searchAbortRef = useRef(null);

  useEffect(() => {
    if (containerRef.current) {
      L.DomEvent.disableClickPropagation(containerRef.current);
      L.DomEvent.disableScrollPropagation(containerRef.current);
    }
    return () => {
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
    };
  }, []);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return;

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    searchAbortRef.current = controller;

    setIsSearching(true);
    setErrorMsg('');

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&addressdetails=1&q=${encodeURIComponent(trimmedQuery)}`,
        {
          signal: controller ? controller.signal : undefined,
          headers: { 'User-Agent': 'TravelMapIndia/1.0' },
        }
      );

      if (!response.ok) {
        throw new Error(`Search failed: ${response.status}`);
      }

      const data = await response.json();

      if (data && data.length > 0) {
        const result = data[0];

        if (result.address && result.address.country_code && result.address.country_code !== 'in') {
          setErrorMsg('Location not found in India. Try another city or place.');
          return;
        }

        const lat = parseFloat(result.lat);
        const lon = parseFloat(result.lon);

        const address = result.address || {};
        const city =
          address.city ||
          address.town ||
          address.village ||
          address.county ||
          address.state_district ||
          result.name ||
          'Unknown Location';
        const state = address.state || '';

        let locationName = city;
        if (state && city !== state) {
          locationName = `${city}, ${state}`;
        } else if (state && city === state) {
          locationName = state;
        }

        map.flyTo([lat, lon], 13, {
          animate: true,
          duration: 1.5,
        });

        const today = new Date();
        const formattedDate = today.toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });

        const newLocation = {
          id: `loc-${Date.now()}`,
          lat,
          lng: lon,
          name: locationName,
          stateName: state,
          lastVisited: formattedDate,
        };

        if (onLocationFound) {
          onLocationFound(newLocation);
        } else if (setSelectedLocation) {
          setSelectedLocation(newLocation);
        }

        setShowLocationCard(true);

        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: 'search_location',
          search_term: trimmedQuery,
        });
      } else {
        setErrorMsg('Location not found. Try another city or place.');
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return;
      }
      console.error('Search error:', err);
      setErrorMsg('Unable to search right now. Please try again.');
    } finally {
      if (searchAbortRef.current === controller) {
        searchAbortRef.current = null;
        setIsSearching(false);
      }
    }
  };

  const handleClearQuery = () => {
    setQuery('');
    setErrorMsg('');
  };

  return (
    <div
      ref={containerRef}
      className="absolute top-3 left-3 right-3 md:top-4 md:left-4 md:right-auto md:w-[330px] lg:w-[370px] z-[1000]"
    >
      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-2"
        role="search"
        aria-label="Search locations in India"
      >
        <div className="relative flex items-center bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_10px_28px_-12px_rgba(41,37,33,0.18)] transition-all duration-150 focus-within:border-[#D93608] focus-within:ring-2 focus-within:ring-[#D93608]/15">
          <svg
            className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>

          <input
            type="text"
            placeholder="Search a city or place in India..."
            aria-label="Search a city or place in India"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            className="flex-1 min-w-0 h-11 pl-10 pr-2 bg-transparent text-[#292521] text-sm outline-none placeholder:text-stone-400 font-sans"
            disabled={isSearching}
          />

          {query && !isSearching && (
            <button
              type="button"
              onClick={handleClearQuery}
              aria-label="Clear search query"
              className="p-1.5 mr-0.5 rounded-lg text-stone-400 hover:text-[#292521] hover:bg-[#F3EFE6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}

          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="mr-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] disabled:bg-none disabled:bg-stone-200 disabled:text-stone-400 transition-all cursor-pointer disabled:cursor-not-allowed flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            title="Search India"
            aria-label="Search location"
          >
            {isSearching ? (
              <span
                className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"
                aria-hidden="true"
              />
            ) : (
              <span>Go</span>
            )}
          </button>
        </div>

        {isSearching && (
          <div
            role="status"
            aria-live="polite"
            className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl border border-[#E9E3D9] shadow-sm text-xs text-stone-600 font-medium"
          >
            Searching places in India...
          </div>
        )}

        {errorMsg && !isSearching && (
          <div
            role="alert"
            className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl border border-red-200 shadow-sm text-xs text-red-700 font-medium"
          >
            {errorMsg}
          </div>
        )}
      </form>
    </div>
  );
};

export default SearchLocation;
