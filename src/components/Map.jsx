import React, { useState, useMemo, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap, Tooltip } from 'react-leaflet';
import { useNavigate, useLocation } from 'react-router-dom';
import L from 'leaflet';
import SearchLocation from './SearchLocation';
import LocationFilterPanel from './LocationFilterPanel';

// Fix for default Leaflet marker icon issue in React-Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    tooltipAnchor: [16, -28],
    shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const REVERSE_GEOCODE_CACHE = new Map();
const MAX_GEOCODE_CACHE_SIZE = 150;

const toRoundedCoordKey = (lat, lng) => `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;

const getCachedReverseGeocode = (key) => REVERSE_GEOCODE_CACHE.get(key) || null;

const setCachedReverseGeocode = (key, value) => {
  if (REVERSE_GEOCODE_CACHE.has(key)) {
    REVERSE_GEOCODE_CACHE.delete(key);
  } else if (REVERSE_GEOCODE_CACHE.size >= MAX_GEOCODE_CACHE_SIZE) {
    const oldestKey = REVERSE_GEOCODE_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      REVERSE_GEOCODE_CACHE.delete(oldestKey);
    }
  }
  REVERSE_GEOCODE_CACHE.set(key, value);
};

// Helper to determine whether two location records match
const isSameLocation = (locA, locB) => {
  if (!locA || !locB) return false;
  if (locA.id && locB.id && locA.id === locB.id) return true;
  return (
    Math.abs(Number(locA.lat) - Number(locB.lat)) < 0.0001 &&
    Math.abs(Number(locA.lng) - Number(locB.lng)) < 0.0001
  );
};

import { DEFAULT_DEMO_LOCATIONS, parseVisitDate } from '../data/locations';
import {
  resolveLocationId,
  resolveMemoryCoordinates,
} from '../utils/memoryStorage';
import { useMemoriesWithPhotos } from '../hooks/useMemoriesWithPhotos';

// Component to handle map clicks
const MapClickHandler = ({ onMapClick }) => {
  useMapEvents({
    click: (e) => {
      try {
        if (e && e.latlng) {
          onMapClick({
            lat: e.latlng.lat,
            lng: e.latlng.lng
          });
        }
      } catch (error) {
        console.error("Failed to handle map click:", error);
      }
    }
  });
  return null;
};

// Component to handle focusing on an incoming target location from navigation state or panel selection
const MapFocusHandler = ({ targetLocation }) => {
  const map = useMap();
  const focusedRef = useRef(null);

  useEffect(() => {
    if (targetLocation && targetLocation.lat && targetLocation.lng) {
      const targetKey =
        targetLocation._focusNonce
          ? `nonce-${targetLocation._focusNonce}`
          : targetLocation.id || `${targetLocation.lat},${targetLocation.lng}`;
      if (focusedRef.current !== targetKey) {
        focusedRef.current = targetKey;
        const targetZoom = targetLocation._focusNonce
          ? Math.max(map.getZoom(), 9)
          : 12;
        const timer = setTimeout(() => {
          map.flyTo([targetLocation.lat, targetLocation.lng], targetZoom, {
            animate: true,
            duration: 1.0,
          });
        }, 120);
        return () => clearTimeout(timer);
      }
    }
  }, [map, targetLocation]);

  return null;
};

// Center of India approximately
const centerPosition = [22.9734, 78.6569];

// Bounding box for India region
const indiaBounds = [
  [6.0, 68.0],
  [37.5, 97.5]
];

const FitIndiaBounds = () => {
    const map = useMap();

    useEffect(() => {
        let isActive = true;
        const timer = setTimeout(() => {
            if (!isActive || !map || !map._mapPane) {
                return;
            }
            map.invalidateSize();
            
            // Automatically fit the map to the India bounds with padding
            map.fitBounds(indiaBounds, {
                padding: [20, 20],
                animate: false
            });

            // Lock the minimum zoom to whatever zoom was calculated to fit India
            // This prevents zooming out further than the whole country view
            map.setMinZoom(map.getZoom());
        }, 100);

        return () => {
            isActive = false;
            clearTimeout(timer);
        };
    }, [map]);

    return null;
};

const MapResizeHandler = () => {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    observer.observe(container);

    return () => observer.disconnect();
  }, [map]);

  return null;
};

const MapControls = ({ hasSelectedLocation, onClearSelectedLocation }) => {
  const map = useMap();
  const controlsRef = useRef(null);

  useEffect(() => {
    if (controlsRef.current) {
      L.DomEvent.disableClickPropagation(controlsRef.current);
      L.DomEvent.disableScrollPropagation(controlsRef.current);
    }
  }, [hasSelectedLocation]);

  const handleZoomIn = () => {
    map.zoomIn();
  };

  const handleZoomOut = () => {
    map.zoomOut();
  };

  const handleResetView = () => {
    map.fitBounds(indiaBounds, {
      padding: [24, 24],
      animate: true,
    });
  };

  return (
    <div
      ref={controlsRef}
      className="absolute bottom-6 right-3 sm:right-4 z-[1000] flex flex-col items-end gap-2 font-sans"
    >
      {hasSelectedLocation && (
        <button
          type="button"
          onClick={onClearSelectedLocation}
          aria-label="Clear selected location marker"
          title="Clear selected location"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-[#E9E3D9] hover:border-[#D93608]/50 text-xs font-semibold text-[#292521] hover:text-[#C92D00] shadow-[0_8px_22px_-8px_rgba(41,37,33,0.2)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
        >
          <span>Clear Pin</span>
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}

      <div
        role="group"
        aria-label="Map controls"
        className="bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_10px_28px_-10px_rgba(41,37,33,0.2)] overflow-hidden flex flex-col divide-y divide-[#F3EFE6]"
      >
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in"
          title="Zoom in"
          className="w-10 h-10 flex items-center justify-center text-[#292521] hover:bg-[#F8F6F1] hover:text-[#D93608] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D93608]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        </button>

        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out"
          title="Zoom out"
          className="w-10 h-10 flex items-center justify-center text-[#292521] hover:bg-[#F8F6F1] hover:text-[#D93608] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D93608]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12h-15" />
          </svg>
        </button>

        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset map view to India"
          title="Reset map view"
          className="w-10 h-10 flex items-center justify-center text-[#292521] hover:bg-[#F8F6F1] hover:text-[#D93608] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D93608]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z"
            />
          </svg>
        </button>
      </div>
    </div>
  );
};

const MapInner = ({
  memories = [],
  photoUrls = {},
  onLocationsStatsChange = null,
}) => {
  const routerLocation = useLocation();
  const navSelected = routerLocation?.state?.selectedLocation;

  // Underlying locations dataset: single source of truth initialized from localStorage or defaults
  const [locations, setLocations] = useState(() => {
    let base = DEFAULT_DEMO_LOCATIONS;
    try {
      const savedLocations = localStorage.getItem('travelMapLocations');
      if (savedLocations) {
        const parsed = JSON.parse(savedLocations);
        if (Array.isArray(parsed) && parsed.length > 0) {
          base = parsed;
        }
      }
    } catch (error) {
      console.error("Error reading travelMapLocations from localStorage:", error);
    }

    if (navSelected && navSelected.lat && navSelected.lng) {
      const exists = base.some((d) => isSameLocation(d, navSelected));
      if (!exists) {
        return [navSelected, ...base];
      }
      return base;
    }

    // Merge with any existing single selectedLocation from localStorage if available
    try {
      const savedSelected = localStorage.getItem('travelMapSelectedLocation');
      if (savedSelected) {
        const parsed = JSON.parse(savedSelected);
        if (parsed && parsed.lat && parsed.lng) {
          const exists = base.some((d) => isSameLocation(d, parsed));
          if (!exists) {
            return [parsed, ...base];
          }
        }
      }
    } catch (error) {
      console.error("Error reading travelMapSelectedLocation:", error);
    }

    return base;
  });

  const [selectedLocation, setSelectedLocation] = useState(() => {
    if (navSelected && navSelected.lat && navSelected.lng) {
      return navSelected;
    }
    try {
      const savedLocation = localStorage.getItem('travelMapSelectedLocation');
      if (savedLocation) {
        return JSON.parse(savedLocation);
      }
    } catch (error) {
      console.error("Error reading localStorage:", error);
    }
    return null;
  });

  const [showLocationCard, setShowLocationCard] = useState(() => {
    return Boolean(navSelected && navSelected.lat && navSelected.lng);
  });
  const [focusTarget, setFocusTarget] = useState(() =>
    navSelected && navSelected.lat && navSelected.lng ? navSelected : null
  );

  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [sortBy, setSortBy] = useState('name-asc');

  const hideTimerRef = useRef(null);
  const reverseGeocodeAbortRef = useRef(null);
  const navigate = useNavigate();

  // Persist locations to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('travelMapLocations', JSON.stringify(locations));
    } catch (error) {
      console.error("Error writing travelMapLocations to localStorage:", error);
    }
  }, [locations]);

  // Persist selected location to localStorage
  useEffect(() => {
    if (selectedLocation) {
      localStorage.setItem('travelMapSelectedLocation', JSON.stringify(selectedLocation));
    } else {
      localStorage.removeItem('travelMapSelectedLocation');
    }
  }, [selectedLocation]);

  // Compute available unique states from locations where stateName exists
  const availableStates = useMemo(() => {
    const states = new Set(locations.map((loc) => loc.stateName).filter(Boolean));
    return Array.from(states).sort();
  }, [locations]);

  // Derive filtered and sorted locations without mutating original array
  const filteredLocations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    // 1. Filter by location name or state name, plus state dropdown
    const filtered = locations.filter((loc) => {
      const matchesName = loc.name && loc.name.toLowerCase().includes(query);
      const matchesStateSearch = loc.stateName && loc.stateName.toLowerCase().includes(query);
      const matchesQuery = !query || matchesName || matchesStateSearch;
      const matchesState = selectedState === 'All' || loc.stateName === selectedState;
      return matchesQuery && matchesState;
    });

    // 2. Sort without mutating original objects
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name-asc') {
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'name-desc') {
        return (b.name || '').localeCompare(a.name || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'date-desc') {
        const timeA = parseVisitDate(a.lastVisited);
        const timeB = parseVisitDate(b.lastVisited);
        if (timeA !== null && timeB !== null) {
          if (timeB !== timeA) return timeB - timeA;
          return (a.name || '').localeCompare(b.name || '');
        }
        if (timeA !== null) return -1;
        if (timeB !== null) return 1;
        return (a.name || '').localeCompare(b.name || '');
      }
      if (sortBy === 'date-asc') {
        const timeA = parseVisitDate(a.lastVisited);
        const timeB = parseVisitDate(b.lastVisited);
        if (timeA !== null && timeB !== null) {
          if (timeA !== timeB) return timeA - timeB;
          return (a.name || '').localeCompare(b.name || '');
        }
        if (timeA !== null) return -1;
        if (timeB !== null) return 1;
        return (a.name || '').localeCompare(b.name || '');
      }
      return 0;
    });
  }, [locations, searchQuery, selectedState, sortBy]);

  // Check if any filter or non-default sort is active
  const isFilterActive = searchQuery.trim() !== '' || selectedState !== 'All' || sortBy !== 'name-asc';

  // Reset filters to defaults
  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedState('All');
    setSortBy('name-asc');
  };

  const handleMouseEnter = () => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setShowLocationCard(true);
  };

  const handleMouseLeave = () => {
    hideTimerRef.current = setTimeout(() => {
      setShowLocationCard(false);
    }, 250);
  };

  // Add or update location in the dataset safely
  const saveLocationToDataset = (newLoc) => {
    setLocations((prev) => {
      const exists = prev.some((l) => isSameLocation(l, newLoc));
      if (exists) return prev;
      return [newLoc, ...prev];
    });
  };

  const handleMapClick = async (coords) => {
    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    const coordKey = toRoundedCoordKey(coords.lat, coords.lng);
    const cachedResult = getCachedReverseGeocode(coordKey);
    if (cachedResult) {
      const completedLoc = {
        id: `loc-${Date.now()}`,
        lat: coords.lat,
        lng: coords.lng,
        name: cachedResult.locationName,
        stateName: cachedResult.state,
        lastVisited: formattedDate,
      };
      setSelectedLocation(completedLoc);
      saveLocationToDataset(completedLoc);
      setShowLocationCard(true);
      return;
    }

    if (reverseGeocodeAbortRef.current) {
      reverseGeocodeAbortRef.current.abort();
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    reverseGeocodeAbortRef.current = controller;

    const pendingLoc = {
      id: `loc-${Date.now()}`,
      lat: coords.lat,
      lng: coords.lng,
      name: "Locating...",
      stateName: "",
      lastVisited: formattedDate
    };

    setSelectedLocation(pendingLoc);
    setShowLocationCard(true);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}`,
        {
          signal: controller ? controller.signal : undefined,
          headers: {
            'User-Agent': 'TravelMapIndia/1.0'
          }
        }
      );

      if (!response.ok) {
        throw new Error(`Reverse geocoding failed: ${response.status}`);
      }

      const data = await response.json();
      const address = data.address || {};
      const city = address.city || address.town || address.village || address.county || address.state_district || "Unknown Location";
      const state = address.state || "";
      
      let locationName = city;
      if (state && city !== state) {
        locationName = `${city}, ${state}`;
      } else if (state && city === state) {
         locationName = state;
      }

      setCachedReverseGeocode(coordKey, { locationName, state });

      const completedLoc = {
        id: `loc-${Date.now()}`,
        lat: coords.lat,
        lng: coords.lng,
        name: locationName,
        stateName: state,
        lastVisited: formattedDate
      };

      setSelectedLocation(completedLoc);
      saveLocationToDataset(completedLoc);

    } catch (error) {
      if (error && error.name === 'AbortError') {
        return;
      }
      console.error("Reverse geocoding failed:", error);
      
      const fallbackLoc = {
        id: `loc-${Date.now()}`,
        lat: coords.lat,
        lng: coords.lng,
        name: "Selected Location",
        stateName: "",
        lastVisited: formattedDate
      };

      setSelectedLocation(fallbackLoc);
      saveLocationToDataset(fallbackLoc);
    } finally {
      if (reverseGeocodeAbortRef.current === controller) {
        reverseGeocodeAbortRef.current = null;
      }
    }
  };

  const handleLocationFound = (newLoc) => {
    setSelectedLocation(newLoc);
    saveLocationToDataset(newLoc);
    setShowLocationCard(true);
  };

  const handleSelectLocation = (loc) => {
    setSelectedLocation(loc);
    setShowLocationCard(true);
    if (loc && loc.lat && loc.lng) {
      setFocusTarget({
        lat: loc.lat,
        lng: loc.lng,
        _focusNonce: Date.now(),
      });
    }
  };

  const handleClearSelectedLocation = () => {
    setSelectedLocation(null);
    setShowLocationCard(false);
  };

  const handleViewDetails = (locToView) => {
    const target = locToView || selectedLocation;
    if (target) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: "view_location",
        location_name: target.name
      });
      navigate('/location/details', { state: target });
    }
  };

  // Cleanup timer and pending requests on unmount
  useEffect(() => {
    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
      if (reverseGeocodeAbortRef.current) {
        reverseGeocodeAbortRef.current.abort();
      }
    };
  }, []);

  const memoriesAddedCount = memories.length;

  // Associate real saved memory counts and first available thumbnails per saved location
  const locationMetaMap = useMemo(() => {
    const meta = {};
    const keyById = new Map();
    const keyByName = new Map();
    const keyByCoords = new Map();

    locations.forEach((loc) => {
      const coordKey = toRoundedCoordKey(loc.lat || 0, loc.lng || 0);
      const key = loc.id || `${coordKey}-${loc.name || ''}`;
      meta[key] = { memoryCount: 0, thumbnailUrl: null };
      const resolvedId = resolveLocationId(loc);
      if (resolvedId) keyById.set(resolvedId, key);
      if (loc.id) keyById.set(loc.id, key);
      if (typeof loc.name === 'string' && loc.name.trim()) {
        keyByName.set(loc.name.trim().toLowerCase(), key);
      }
      if (Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lng))) {
        keyByCoords.set(coordKey, key);
      }
    });

    memories.forEach((memory) => {
      let targetKey = null;

      if (memory.locationId && keyById.has(memory.locationId)) {
        targetKey = keyById.get(memory.locationId);
      } else {
        const coords = resolveMemoryCoordinates(memory, locations);
        if (coords) {
          targetKey = keyByCoords.get(toRoundedCoordKey(coords.lat, coords.lng)) || null;
        }
      }

      if (!targetKey && typeof memory.locationName === 'string' && memory.locationName.trim()) {
        targetKey = keyByName.get(memory.locationName.trim().toLowerCase()) || null;
      }

      if (!targetKey || !meta[targetKey]) return;

      meta[targetKey].memoryCount += 1;
      if (!meta[targetKey].thumbnailUrl && Array.isArray(memory.photoIds)) {
        const firstVerifiedPhotoId = memory.photoIds.find((pid) => Boolean(photoUrls[pid]));
        if (firstVerifiedPhotoId) {
          meta[targetKey].thumbnailUrl = photoUrls[firstVerifiedPhotoId];
        }
      }
    });

    return meta;
  }, [locations, memories, photoUrls]);

  // Dashboard statistics based on total dataset to preserve intended meaning
  const totalPlacesVisited = locations.length;
  const uniqueStatesCount = useMemo(() => {
    return new Set(locations.map((loc) => loc.stateName).filter(Boolean)).size;
  }, [locations]);

  useEffect(() => {
    if (typeof onLocationsStatsChange === 'function') {
      onLocationsStatsChange({
        placesVisited: totalPlacesVisited,
        statesCovered: uniqueStatesCount,
      });
    }
  }, [onLocationsStatsChange, totalPlacesVisited, uniqueStatesCount]);

  const handleEmptyAddAction = () => {
    const searchInput = document.querySelector('input[aria-label="Search a city or place in India"]');
    if (searchInput && typeof searchInput.focus === 'function') {
      searchInput.focus();
    }
  };

  return (
    <div className="absolute inset-0 z-0 flex bg-[#F8F6F1] overflow-hidden">
      {/* Left Sidebar (Desktop & Tablet) + Mobile Collapsible Sheet */}
      <LocationFilterPanel
        locations={locations}
        filteredLocations={filteredLocations}
        selectedLocation={selectedLocation}
        onSelectLocation={handleSelectLocation}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedState={selectedState}
        setSelectedState={setSelectedState}
        availableStates={availableStates}
        sortBy={sortBy}
        setSortBy={setSortBy}
        onClearFilters={handleClearFilters}
        isFilterActive={isFilterActive}
        onViewDetails={handleViewDetails}
        locationMetaMap={locationMetaMap}
        stats={{
          placesVisited: totalPlacesVisited,
          statesCovered: uniqueStatesCount,
          memoriesAdded: memoriesAddedCount,
        }}
        onEmptyAddAction={handleEmptyAddAction}
      />

      {/* Right Side Interactive India Map (~65% Desktop) */}
      <div className="relative flex-1 h-full min-w-0">
        <MapContainer
          center={centerPosition}
          zoom={5}
          maxZoom={18}
          maxBounds={indiaBounds}
          maxBoundsViscosity={1.0}
          scrollWheelZoom={true}
          zoomControl={false}
          className="w-full h-full z-0"
        >
          <FitIndiaBounds />
          <MapResizeHandler />
          <MapFocusHandler targetLocation={focusTarget} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <SearchLocation
            setSelectedLocation={setSelectedLocation}
            setShowLocationCard={setShowLocationCard}
            onLocationFound={handleLocationFound}
          />

          <MapControls
            hasSelectedLocation={Boolean(selectedLocation)}
            onClearSelectedLocation={handleClearSelectedLocation}
          />

          <MapClickHandler onMapClick={handleMapClick} />

          {/* Only the currently selected location is visually represented by a marker */}
          {selectedLocation && (
            <Marker
              position={[selectedLocation.lat, selectedLocation.lng]}
              eventHandlers={{
                mouseover: handleMouseEnter,
                mouseout: handleMouseLeave,
                click: handleMouseEnter, // Handle mobile taps
                dblclick: (e) => {
                  // Prevent map zoom on double-click
                  if (e.originalEvent) {
                    L.DomEvent.stopPropagation(e.originalEvent);
                  }
                  handleClearSelectedLocation();
                },
              }}
            >
              {/* Tooltip acts as a hover card on desktop, tap card on mobile.
                  interactive={true} ensures we can click inside it.
                  permanent={true} allows us to control its visibility entirely with React state. */}
              {showLocationCard && (
                <Tooltip
                  direction="top"
                  offset={[0, -40]}
                  opacity={1}
                  interactive={true}
                  permanent={true}
                >
                  <div
                    className="flex flex-col gap-1 p-2 font-sans cursor-pointer group min-w-[160px]"
                    onClick={() => handleViewDetails(selectedLocation)}
                    onMouseEnter={handleMouseEnter}
                    onMouseLeave={handleMouseLeave}
                  >
                    <span className="font-bold font-serif text-[#292521] text-[16px] leading-tight tracking-tight">
                      {selectedLocation.name}
                    </span>
                    {selectedLocation.lastVisited ? (
                      <span className="text-stone-500 text-[11px] font-medium border-b border-[#E9E3D9] pb-2 mb-1 uppercase tracking-wide">
                        Visited: <span className="text-[#292521]">{selectedLocation.lastVisited}</span>
                      </span>
                    ) : (
                      <span className="text-stone-400 text-[11px] italic border-b border-[#E9E3D9] pb-2 mb-1">
                        Visit date not recorded
                      </span>
                    )}
                    <span className="text-[#D93608] text-[13px] font-semibold group-hover:text-[#B52800] transition-colors flex items-center justify-between">
                      View Journal <span className="transform group-hover:translate-x-1 transition-transform">→</span>
                    </span>
                  </div>
                </Tooltip>
              )}
            </Marker>
          )}
        </MapContainer>

        {/* Mobile Compact Travel Statistics Strip (desktop/tablet stats live in Left Sidebar) */}
        <section
          aria-label="Travel Statistics"
          className="md:hidden absolute top-[66px] left-3 right-3 z-[1000] bg-white/95 backdrop-blur-md py-2 px-3 rounded-2xl shadow-[0_10px_28px_-12px_rgba(41,37,33,0.18)] border border-[#E9E3D9] grid grid-cols-3 divide-x divide-[#E9E3D9] pointer-events-none"
        >
          <div className="px-1.5 text-center min-w-0">
            <span className="block font-bold font-serif text-[#292521] text-sm leading-none">
              {totalPlacesVisited}
            </span>
            <span className="block text-stone-500 text-[9px] font-semibold uppercase tracking-wider mt-0.5 truncate">
              Places Visited
            </span>
          </div>

          <div className="px-1.5 text-center min-w-0">
            <span className="block font-bold font-serif text-[#292521] text-sm leading-none">
              {uniqueStatesCount}
            </span>
            <span className="block text-stone-500 text-[9px] font-semibold uppercase tracking-wider mt-0.5 truncate">
              States Covered
            </span>
          </div>

          <div className="px-1.5 text-center min-w-0">
            <span className="block font-bold font-serif text-[#D93608] text-sm leading-none">
              {memoriesAddedCount}
            </span>
            <span className="block text-stone-500 text-[9px] font-semibold uppercase tracking-wider mt-0.5 truncate">
              Memories Added
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};

const StandaloneMap = ({ onLocationsStatsChange }) => {
  const { memories, photoUrls } = useMemoriesWithPhotos();
  return (
    <MapInner
      memories={memories}
      photoUrls={photoUrls}
      onLocationsStatsChange={onLocationsStatsChange}
    />
  );
};

const TravelMap = ({
  memories = null,
  photoUrls = null,
  onLocationsStatsChange = null,
}) => {
  if (Array.isArray(memories) && photoUrls !== null) {
    return (
      <MapInner
        memories={memories}
        photoUrls={photoUrls}
        onLocationsStatsChange={onLocationsStatsChange}
      />
    );
  }
  return <StandaloneMap onLocationsStatsChange={onLocationsStatsChange} />;
};

export default TravelMap;
