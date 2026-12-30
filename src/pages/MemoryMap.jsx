import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import StatusBanner from '../components/ui/StatusBanner';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  BTN_PRIMARY_CLASS,
  SELECT_CLASS,
} from '../styles/designTokens';
import {
  resolveMemoryCoordinates,
  resolveMemoryStateName,
} from '../utils/memoryStorage';
import { useMemoriesWithPhotos, formatMemoryDate } from '../hooks/useMemoriesWithPhotos';
import { getOptimizedPhotoUrl } from '../utils/memoryPhotoManager';
import { isSafeMarkerImageUrl } from '../utils/urlSecurity';

const CENTER_POSITION = [22.9734, 78.6569];
const INDIA_BOUNDS = [
  [6.0, 68.0],
  [37.5, 97.5],
];

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getVisitTimestamp = (memory) => {
  if (memory && memory.visitDate) {
    const visitTs = Date.parse(`${memory.visitDate}T00:00:00`);
    if (!Number.isNaN(visitTs)) return visitTs;
  }
  return 0;
};

const getSortableTime = (memory) => {
  const visitTs = getVisitTimestamp(memory);
  if (visitTs) return visitTs;
  const fallbackTs = Date.parse((memory && (memory.updatedAt || memory.createdAt)) || '');
  return Number.isNaN(fallbackTs) ? 0 : fallbackTs;
};

const getCreatedTimestamp = (memory) => {
  const ts = Date.parse((memory && (memory.createdAt || memory.updatedAt)) || '');
  if (!Number.isNaN(ts)) return ts;
  return getVisitTimestamp(memory);
};

const getMemoryYear = (memory) => {
  if (!memory || typeof memory.visitDate !== 'string') return '';
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(memory.visitDate.trim());
  return match ? match[1] : '';
};

const createMemoryMarkerIcon = ({ thumbnailUrl, count, isSelected, locationName }) => {
  const safeName = escapeHtml(locationName || 'Saved memory');
  const ringColor = isSelected ? '#D93608' : '#FFFFFF';
  const outerShadow = isSelected
    ? '0 0 0 4px rgba(217, 54, 8, 0.28), 0 12px 24px -6px rgba(41, 37, 33, 0.45)'
    : '0 8px 20px -6px rgba(41, 37, 33, 0.35)';
  const scaleTransform = isSelected ? 'transform: scale(1.14);' : '';
  const countBadge =
    count > 1
      ? `<span style="position:absolute;top:-5px;right:-6px;min-width:18px;height:18px;padding:0 5px;border-radius:9999px;background:#D93608;color:#FFFFFF;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.22);font-family:Inter,sans-serif;">${count}</span>`
      : '';

  if (thumbnailUrl && isSafeMarkerImageUrl(thumbnailUrl)) {
    const optimizedThumbUrl = getOptimizedPhotoUrl(thumbnailUrl, 'thumbnail');
    const safeUrl = escapeHtml(optimizedThumbUrl);
    return L.divIcon({
      className: 'tm-custom-marker',
      iconSize: [48, 56],
      iconAnchor: [24, 54],
      html: `
        <div style="position:relative;width:48px;height:56px;display:flex;flex-direction:column;align-items:center;${scaleTransform}transition:transform 160ms ease;" aria-label="${safeName}">
          <div style="position:relative;width:46px;height:46px;border-radius:9999px;border:3px solid ${ringColor};background:#F3EFE6;overflow:hidden;box-shadow:${outerShadow};">
            <img src="${safeUrl}" alt="${safeName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
          </div>
          ${countBadge}
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${ringColor};margin-top:-1px;filter:drop-shadow(0 2px 2px rgba(41,37,33,0.2));"></div>
        </div>
      `,
    });
  }

  return L.divIcon({
    className: 'tm-custom-marker',
    iconSize: [38, 46],
    iconAnchor: [19, 44],
    html: `
      <div style="position:relative;width:38px;height:46px;display:flex;flex-direction:column;align-items:center;${scaleTransform}transition:transform 160ms ease;" aria-label="${safeName}">
        <div style="position:relative;width:36px;height:36px;border-radius:9999px;border:3px solid ${isSelected ? '#292521' : '#FFFFFF'};background:linear-gradient(135deg,#E64A19,#C92D00);color:#FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:${outerShadow};">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 21s-6-4.35-6-10a6 6 0 1 1 12 0c0 5.65-6 10-6 10z"></path>
            <circle cx="12" cy="11" r="2.2"></circle>
          </svg>
        </div>
        ${countBadge}
        <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:8px solid ${isSelected ? '#292521' : '#FFFFFF'};margin-top:-1px;"></div>
      </div>
    `,
  });
};

const MemoryMarkerItem = React.memo(({ group, thumbnailUrl, isSelected, onSelect }) => {
  const icon = useMemo(
    () =>
      createMemoryMarkerIcon({
        thumbnailUrl,
        count: group.memories.length,
        isSelected,
        locationName: group.locationName,
      }),
    [thumbnailUrl, group.memories.length, isSelected, group.locationName]
  );

  const eventHandlers = useMemo(
    () => ({
      click: () => onSelect(group),
    }),
    [onSelect, group]
  );

  return (
    <Marker
      position={[group.lat, group.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1000 : 0}
      eventHandlers={eventHandlers}
    />
  );
});

const fitMapToGroups = (map, groups, animate = true) => {
  if (!map) return;

  if (groups.length === 0) {
    map.fitBounds(INDIA_BOUNDS, { padding: [24, 24], animate });
    return;
  }

  if (groups.length === 1) {
    const targetZoom = Math.max(map.getMinZoom() || 4, 7);
    map.setView([groups[0].lat, groups[0].lng], targetZoom, { animate });
    return;
  }

  const bounds = L.latLngBounds(groups.map((g) => [g.lat, g.lng]));
  map.fitBounds(bounds, {
    padding: [64, 64],
    maxZoom: 11,
    animate,
  });
};

const MemoryMapController = ({
  markerGroups,
  resetTrigger,
  focusRequest,
}) => {
  const map = useMap();
  const initializedRef = useRef(false);
  const lastResetRef = useRef(resetTrigger);
  const lastFocusNonceRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
      if (!initializedRef.current) {
        map.fitBounds(INDIA_BOUNDS, { padding: [24, 24], animate: false });
        map.setMinZoom(map.getZoom());
        initializedRef.current = true;
      }
      fitMapToGroups(map, markerGroups, false);
    }, 100);

    return () => clearTimeout(timer);
  }, [map, markerGroups]);

  useEffect(() => {
    if (!initializedRef.current || lastResetRef.current === resetTrigger) {
      return;
    }
    lastResetRef.current = resetTrigger;
    fitMapToGroups(map, markerGroups, true);
  }, [map, markerGroups, resetTrigger]);

  useEffect(() => {
    if (!focusRequest || lastFocusNonceRef.current === focusRequest.nonce) {
      return;
    }
    lastFocusNonceRef.current = focusRequest.nonce;

    const targetZoom = Math.max(map.getZoom(), 10);
    map.flyTo([focusRequest.lat, focusRequest.lng], targetZoom, {
      animate: true,
      duration: 0.85,
    });
  }, [map, focusRequest]);

  return null;
};

const FloatingMapControls = ({
  onResetView,
  canLocateSelected,
  onLocateSelected,
}) => {
  const map = useMap();
  const controlsRef = useRef(null);

  useEffect(() => {
    if (controlsRef.current) {
      L.DomEvent.disableClickPropagation(controlsRef.current);
      L.DomEvent.disableScrollPropagation(controlsRef.current);
    }
  }, [canLocateSelected]);

  return (
    <div
      ref={controlsRef}
      className="absolute right-3 sm:right-4 top-20 sm:top-24 md:top-1/2 md:-translate-y-1/2 z-[1040] flex flex-col items-end gap-2 font-sans"
    >
      <div
        role="group"
        aria-label="Map zoom and navigation controls"
        className="bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_12px_30px_-10px_rgba(41,37,33,0.22)] overflow-hidden flex flex-col divide-y divide-[#F3EFE6]"
      >
        <button
          type="button"
          onClick={() => map.zoomIn()}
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
          onClick={() => map.zoomOut()}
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
          onClick={onResetView}
          aria-label="Reset map view"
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

        <button
          type="button"
          onClick={onLocateSelected}
          disabled={!canLocateSelected}
          aria-label="Locate selected memory on map"
          title={canLocateSelected ? 'Locate selected memory' : 'Select a mapped memory first'}
          className="w-10 h-10 flex items-center justify-center text-[#292521] hover:bg-[#F8F6F1] hover:text-[#D93608] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D93608]"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3m0 12v3m9-9h-3M6 12H3m15.364 0a6.364 6.364 0 11-12.728 0 6.364 6.364 0 0112.728 0z" />
          </svg>
        </button>
      </div>
    </div>
  );
};

const getFirstPhotoUrl = (memory, photoUrls) => {
  if (!memory || !Array.isArray(memory.photoIds)) return null;
  const firstId = memory.photoIds.find((pid) => Boolean(photoUrls[pid]));
  return firstId ? photoUrls[firstId] : null;
};

const countVerifiedPhotos = (memory, photoUrls) => {
  if (!memory || !Array.isArray(memory.photoIds)) return 0;
  const unique = new Set();
  memory.photoIds.forEach((pid) => {
    if (typeof pid === 'string' && photoUrls[pid]) unique.add(pid);
  });
  return unique.size;
};

const MemoryMap = () => {
  const navigate = useNavigate();
  const {
    memories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  } = useMemoriesWithPhotos();

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');

  // Map & Selection states
  const [resetTrigger, setResetTrigger] = useState(0);
  const [focusRequest, setFocusRequest] = useState(null);
  const [previewState, setPreviewState] = useState(null); // { groupKey, memoryId, memoriesList }
  const [modalMemory, setModalMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  // Panel visibility states (desktop collapsible, mobile bottom sheet)
  const [showDesktopPanels, setShowDesktopPanels] = useState(true);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [mobileSheetTab, setMobileSheetTab] = useState('memories'); // 'memories' | 'recent' | 'summary'

  const searchContainerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target)) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Derive available years and states/locations from actual saved memories
  const { availableYears, availableRegions } = useMemo(() => {
    const yearsSet = new Set();
    const regionMap = new Map();

    memories.forEach((memory) => {
      const yr = getMemoryYear(memory);
      if (yr) yearsSet.add(yr);

      const stateName = resolveMemoryStateName(memory);
      const regionLabel = stateName || (memory.locationName || '').trim();
      if (regionLabel) {
        const key = regionLabel.toLowerCase();
        if (!regionMap.has(key)) {
          regionMap.set(key, regionLabel);
        }
      }
    });

    return {
      availableYears: Array.from(yearsSet).sort((a, b) => Number(b) - Number(a)),
      availableRegions: Array.from(regionMap.values()).sort((a, b) => a.localeCompare(b)),
    };
  }, [memories]);

  const effectiveYear =
    selectedYear === 'All' || availableYears.includes(selectedYear) ? selectedYear : 'All';
  const effectiveRegion =
    selectedRegion === 'All' || availableRegions.includes(selectedRegion)
      ? selectedRegion
      : 'All';

  // Filter saved memories according to search query, year, and state/location
  const filteredMemories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return memories.filter((memory) => {
      const titleMatch = (memory.title || '').toLowerCase().includes(query);
      const locationMatch = (memory.locationName || '').toLowerCase().includes(query);
      const stateName = resolveMemoryStateName(memory);
      const stateMatch = stateName.toLowerCase().includes(query);
      const matchesSearch = !query || titleMatch || locationMatch || stateMatch;

      const yr = getMemoryYear(memory);
      const matchesYear = effectiveYear === 'All' || yr === effectiveYear;

      const regionLabel = stateName || (memory.locationName || '').trim();
      const matchesRegion =
        effectiveRegion === 'All' ||
        regionLabel.toLowerCase() === effectiveRegion.toLowerCase() ||
        (memory.locationName || '').trim().toLowerCase() === effectiveRegion.toLowerCase();

      return matchesSearch && matchesYear && matchesRegion;
    });
  }, [memories, searchQuery, effectiveYear, effectiveRegion]);

  // Group filtered memories with valid coordinates into markers (memories without coords stay in lists!)
  const { markerGroups, memoryCoordLookup } = useMemo(() => {
    const groupMap = new Map();
    const coordLookup = new Map();

    filteredMemories.forEach((memory) => {
      const coords = resolveMemoryCoordinates(memory);
      if (!coords) {
        coordLookup.set(memory.id, null);
        return;
      }

      const groupKey = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
      coordLookup.set(memory.id, { groupKey, lat: coords.lat, lng: coords.lng });

      if (!groupMap.has(groupKey)) {
        groupMap.set(groupKey, {
          key: groupKey,
          locationId: memory.locationId,
          locationName: memory.locationName || 'Saved Location',
          lat: coords.lat,
          lng: coords.lng,
          memories: [],
        });
      }
      groupMap.get(groupKey).memories.push(memory);
    });

    const groups = Array.from(groupMap.values()).map((group) => ({
      ...group,
      memories: [...group.memories].sort((a, b) => getSortableTime(b) - getSortableTime(a)),
    }));

    return { markerGroups: groups, memoryCoordLookup: coordLookup };
  }, [filteredMemories]);

  // Real summary statistics (strictly from saved memories & IndexedDB photoUrls)
  const summaryStats = useMemo(() => {
    const uniquePlaceKeys = new Set();
    const uniquePhotoIds = new Set();

    memories.forEach((memory) => {
      const coords = resolveMemoryCoordinates(memory);
      const placeKey = coords
        ? `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`
        : memory.locationId || (memory.locationName || '').trim().toLowerCase() || memory.id;
      uniquePlaceKeys.add(placeKey);

      if (Array.isArray(memory.photoIds)) {
        memory.photoIds.forEach((pid) => {
          if (typeof pid === 'string' && photoUrls[pid]) {
            uniquePhotoIds.add(pid);
          }
        });
      }
    });

    return {
      totalMemories: memories.length,
      placesWithMemories: uniquePlaceKeys.size,
      totalPhotos: uniquePhotoIds.size,
    };
  }, [memories, photoUrls]);

  // Panel A: Your Memories (recently added memories, including unmapped ones)
  const recentlyAddedMemories = useMemo(() => {
    return [...filteredMemories]
      .sort((a, b) => getCreatedTimestamp(b) - getCreatedTimestamp(a))
      .slice(0, 8);
  }, [filteredMemories]);

  // Panel C: Recently Visited locations (sorted by visitDate descending)
  const recentlyVisitedLocations = useMemo(() => {
    const seenKeys = new Set();
    const list = [];

    const sortedByVisit = [...filteredMemories].sort(
      (a, b) => getSortableTime(b) - getSortableTime(a)
    );

    sortedByVisit.forEach((memory) => {
      const coords = resolveMemoryCoordinates(memory);
      const locKey = coords
        ? `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`
        : (memory.locationName || memory.locationId || memory.id).toLowerCase();

      if (seenKeys.has(locKey)) return;
      seenKeys.add(locKey);
      list.push(memory);
    });

    return list.slice(0, 8);
  }, [filteredMemories]);

  // Search dropdown matches
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return [...filteredMemories]
      .sort((a, b) => getSortableTime(b) - getSortableTime(a))
      .slice(0, 8);
  }, [filteredMemories, searchQuery]);

  // Resolve current Floating Preview data cleanly against live memories
  const activePreview = useMemo(() => {
    if (!previewState) return null;

    if (previewState.groupKey) {
      const group = markerGroups.find((g) => g.key === previewState.groupKey);
      if (!group || group.memories.length === 0) return null;
      const selected =
        group.memories.find((m) => m.id === previewState.memoryId) || group.memories[0];
      return {
        groupKey: group.key,
        coords: { lat: group.lat, lng: group.lng },
        selectedMemory: selected,
        groupMemories: group.memories,
      };
    }

    const memory = filteredMemories.find((m) => m.id === previewState.memoryId);
    if (!memory) return null;
    const coordInfo = memoryCoordLookup.get(memory.id) || null;
    const group = coordInfo ? markerGroups.find((g) => g.key === coordInfo.groupKey) : null;
    return {
      groupKey: coordInfo ? coordInfo.groupKey : null,
      coords: coordInfo ? { lat: coordInfo.lat, lng: coordInfo.lng } : null,
      selectedMemory: memory,
      groupMemories: group ? group.memories : [memory],
    };
  }, [previewState, markerGroups, filteredMemories, memoryCoordLookup]);

  const activeFilterCount =
    (effectiveYear !== 'All' ? 1 : 0) + (effectiveRegion !== 'All' ? 1 : 0);
  const hasAnyActiveFilter = searchQuery.trim() !== '' || activeFilterCount > 0;

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedYear('All');
    setSelectedRegion('All');
    setIsSearchDropdownOpen(false);
  };

  const handleSelectMemory = useCallback(
    (memory) => {
      if (!memory) return;
      const coords = resolveMemoryCoordinates(memory);
      const groupKey = coords ? `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}` : null;

      setPreviewState({
        groupKey,
        memoryId: memory.id,
      });

      if (coords) {
        setFocusRequest((prev) => ({
          lat: coords.lat,
          lng: coords.lng,
          nonce: (prev?.nonce || 0) + 1,
        }));
      }

      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setIsMobileSheetOpen(true);
      }
    },
    []
  );

  const handleSelectMarkerGroup = useCallback(
    (group) => {
      if (!group || group.memories.length === 0) return;
      const defaultMemory =
        group.memories.find((m) => Boolean(getFirstPhotoUrl(m, photoUrls))) ||
        group.memories[0];
      setPreviewState({
        groupKey: group.key,
        memoryId: defaultMemory.id,
      });
      setFocusRequest((prev) => ({
        lat: group.lat,
        lng: group.lng,
        nonce: (prev?.nonce || 0) + 1,
      }));

      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setIsMobileSheetOpen(true);
      }
    },
    [photoUrls]
  );

  const handleResetView = () => {
    setResetTrigger((prev) => prev + 1);
  };

  const handleLocateSelected = () => {
    if (!activePreview?.coords) return;
    setFocusRequest((prev) => ({
      lat: activePreview.coords.lat,
      lng: activePreview.coords.lng,
      nonce: (prev?.nonce || 0) + 1,
    }));
  };

  const handleMemorySaved = (savedMemory) => {
    refreshMemories();
    setEditingMemory(null);
    setModalMemory(savedMemory || null);
    setStatusMessage('Memory updated successfully!');
  };

  const handleDeleteMemory = async (memory) => {
    await deleteMemoryWithImages(memory);
    setModalMemory(null);
    setPreviewState((prev) => (prev?.memoryId === memory.id ? null : prev));
    setStatusMessage('Memory deleted.');
  };

  const stopMapPropagation = (e) => {
    e.stopPropagation();
  };

  const renderPreviewCard = (compactMobile = false) => {
    if (!activePreview) return null;
    const { selectedMemory, groupMemories, coords } = activePreview;
    const previewPhotoUrl = getFirstPhotoUrl(selectedMemory, photoUrls);
    const verifiedPhotoCount = countVerifiedPhotos(selectedMemory, photoUrls);
    const totalAttachedCount = Array.isArray(selectedMemory.photoIds)
      ? selectedMemory.photoIds.length
      : 0;
    const displayPhotoCount = verifiedPhotoCount || totalAttachedCount;

    return (
      <section
        aria-label="Selected memory preview"
        onClick={stopMapPropagation}
        className={`bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_18px_42px_-12px_rgba(41,37,33,0.28)] overflow-hidden ${
          compactMobile ? 'w-full' : 'w-full sm:w-[340px]'
        }`}
      >
        {/* Photo Header */}
        <div className="relative aspect-[16/10] bg-[#F3EFE6] border-b border-[#E9E3D9] overflow-hidden">
          {previewPhotoUrl ? (
            <>
              <img
                src={getOptimizedPhotoUrl(previewPhotoUrl, 'card')}
                alt={selectedMemory.title}
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#1c1713]/65 via-transparent to-[#1c1713]/20"
                aria-hidden="true"
              />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F8F6F1] via-[#F3EFE6] to-[#EDE5D8] text-stone-400 px-4 text-center">
              <div className="w-10 h-10 rounded-full bg-white/90 border border-[#E9E3D9] text-[#D93608] flex items-center justify-center mb-1.5 shadow-2xs">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"
                  />
                </svg>
              </div>
              <span className="text-xs font-medium text-stone-500">
                Personal Travel Memory
              </span>
            </div>
          )}

          {/* Close Preview */}
          <button
            type="button"
            onClick={() => setPreviewState(null)}
            aria-label="Close memory preview"
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#292521]/75 hover:bg-[#292521] text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Photo Count & Coordinate Pill */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span className="bg-[#292521]/85 backdrop-blur-xs text-[#F8F6F1] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
              {displayPhotoCount} {displayPhotoCount === 1 ? 'photo' : 'photos'}
            </span>
            {!coords && (
              <span className="bg-amber-900/90 text-amber-100 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                No map coordinates
              </span>
            )}
          </div>
        </div>

        {/* Preview Content */}
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={`${BADGE_ACCENT_CLASS} max-w-[190px]`}>
              <span className="truncate">{selectedMemory.locationName}</span>
            </span>
            <span className="text-stone-500 font-medium shrink-0">
              {formatMemoryDate(selectedMemory.visitDate)}
            </span>
          </div>

          <div>
            <h2 className="font-serif font-bold text-lg text-[#292521] leading-snug line-clamp-2">
              {selectedMemory.title}
            </h2>
            {selectedMemory.description && (
              <p className="text-xs text-stone-600 leading-relaxed line-clamp-2 mt-1">
                {selectedMemory.description}
              </p>
            )}
          </div>

          {/* Multi-memory selector if location has multiple memories */}
          {groupMemories.length > 1 && (
            <div className="pt-2 border-t border-[#F3EFE6] space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                {groupMemories.length} memories at this location
              </p>
              <div className="flex flex-col gap-1 max-h-24 overflow-y-auto pr-0.5">
                {groupMemories.map((item) => {
                  const active = item.id === selectedMemory.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setPreviewState((prev) =>
                          prev ? { ...prev, memoryId: item.id } : prev
                        )
                      }
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-orange-50 border border-orange-200 text-[#C92D00] font-semibold'
                          : 'bg-[#F8F6F1] hover:bg-[#F3EFE6] text-[#292521]'
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      <span className="text-[10px] text-stone-500 shrink-0">
                        {formatMemoryDate(item.visitDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModalMemory(selectedMemory)}
              className={`${BTN_PRIMARY_CLASS} flex-1 !py-2 !text-xs`}
            >
              <span>View Memory</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </section>
    );
  };

  return (
    <>
      <main
        aria-label="Travel Memories Map Dashboard"
        className="relative w-full h-[calc(100vh-3.5rem)] min-h-[560px] lg:min-h-[680px] bg-[#F8F6F1] overflow-hidden"
      >
        <h1 className="sr-only">Travel Memories Map</h1>
        {/* Full-Screen Interactive India Leaflet Map */}
        <MapContainer
          center={CENTER_POSITION}
          zoom={5}
          maxZoom={18}
          maxBounds={INDIA_BOUNDS}
          maxBoundsViscosity={1.0}
          scrollWheelZoom={true}
          zoomControl={false}
          className="w-full h-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MemoryMapController
            markerGroups={markerGroups}
            resetTrigger={resetTrigger}
            focusRequest={focusRequest}
          />

          <FloatingMapControls
            onResetView={handleResetView}
            canLocateSelected={Boolean(activePreview?.coords)}
            onLocateSelected={handleLocateSelected}
          />

          {markerGroups.map((group) => {
            const firstPhotoMemory = group.memories.find((m) =>
              Boolean(getFirstPhotoUrl(m, photoUrls))
            );
            const firstThumbnail = firstPhotoMemory
              ? getFirstPhotoUrl(firstPhotoMemory, photoUrls)
              : null;
            const isSelected = activePreview?.groupKey === group.key;

            return (
              <MemoryMarkerItem
                key={group.key}
                group={group}
                thumbnailUrl={firstThumbnail}
                isSelected={isSelected}
                onSelect={handleSelectMarkerGroup}
              />
            );
          })}
        </MapContainer>

        {/* Top Floating Search & Filter Bar */}
        <div
          ref={searchContainerRef}
          onClick={stopMapPropagation}
          onWheel={stopMapPropagation}
          className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-[1050] max-w-4xl mx-auto pointer-events-none"
        >
          <div className="pointer-events-auto space-y-2">
            <div className="bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_14px_34px_-12px_rgba(41,37,33,0.22)] p-1.5 sm:p-2 flex items-center gap-2">
              {/* Search Input */}
              <div className="relative flex-1 min-w-0 flex items-center">
                <label htmlFor="memory-map-search" className="sr-only">
                  Search memories by title or location name
                </label>
                <svg
                  className="w-4 h-4 text-[#D93608] absolute left-3 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  id="memory-map-search"
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchDropdownOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchDropdownOpen(true);
                  }}
                  placeholder="Search memories by title or place in India..."
                  className="w-full h-10 pl-9 pr-8 bg-transparent text-sm text-[#292521] placeholder:text-stone-400 outline-none font-sans"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchDropdownOpen(false);
                    }}
                    aria-label="Clear search"
                    className="absolute right-1.5 p-1.5 rounded-lg text-stone-400 hover:text-[#292521] hover:bg-[#F3EFE6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Divider */}
              <span className="hidden sm:inline-block h-6 w-px bg-[#E9E3D9]" aria-hidden="true" />

              {/* Compact Filter Toggle Button */}
              <button
                type="button"
                aria-expanded={isFilterPanelOpen}
                aria-controls="memory-map-filters"
                onClick={() => setIsFilterPanelOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 h-10 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                  isFilterPanelOpen || activeFilterCount > 0
                    ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white shadow-2xs'
                    : 'bg-[#F8F6F1] text-[#292521] border border-[#E9E3D9] hover:border-[#D93608]/45'
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75"
                  />
                </svg>
                <span className="hidden sm:inline">Filters</span>
                {activeFilterCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-white text-[#C92D00] text-[11px] font-bold flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {hasAnyActiveFilter && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="hidden md:inline-flex items-center px-3 h-10 rounded-xl text-xs font-semibold text-[#D93608] hover:bg-orange-50 transition-colors cursor-pointer shrink-0"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Search Dropdown Results */}
            {isSearchDropdownOpen && searchQuery.trim() !== '' && (
              <div
                role="listbox"
                aria-label="Matching saved memories"
                className="bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_18px_40px_-14px_rgba(41,37,33,0.25)] max-h-64 overflow-y-auto divide-y divide-[#F3EFE6]"
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-stone-500">
                    No saved memories match &ldquo;{searchQuery.trim()}&rdquo;.
                  </div>
                ) : (
                  searchResults.map((memory) => {
                    const thumb = getFirstPhotoUrl(memory, photoUrls);
                    const hasCoords = Boolean(memoryCoordLookup.get(memory.id));
                    return (
                      <button
                        key={memory.id}
                        type="button"
                        role="option"
                        aria-selected={activePreview?.selectedMemory?.id === memory.id}
                        onClick={() => {
                          setIsSearchDropdownOpen(false);
                          handleSelectMemory(memory);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-orange-50/70 transition-colors cursor-pointer flex items-center gap-3 focus-visible:outline-none focus-visible:bg-orange-50"
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#F3EFE6] border border-[#E9E3D9] shrink-0">
                          {thumb ? (
                            <img
                              src={getOptimizedPhotoUrl(thumb, 'thumbnail')}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#D93608]">
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                                />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#292521] truncate">
                            {memory.title}
                          </p>
                          <p className="text-xs text-stone-500 truncate">
                            {memory.locationName} • {formatMemoryDate(memory.visitDate)}
                          </p>
                        </div>
                        {!hasCoords && (
                          <span className={`${BADGE_NEUTRAL_CLASS} shrink-0`}>Unmapped</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {/* Expandable Filter Popover Bar */}
            {isFilterPanelOpen && (
              <div
                id="memory-map-filters"
                className="bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_16px_36px_-12px_rgba(41,37,33,0.22)] p-3.5 sm:p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                  <div className="lg:col-span-4">
                    <label
                      htmlFor="memory-map-year-filter"
                      className="block text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500 mb-1"
                    >
                      Filter by Year
                    </label>
                    <select
                      id="memory-map-year-filter"
                      value={effectiveYear}
                      onChange={(e) => setSelectedYear(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="All">All Years</option>
                      {availableYears.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-5">
                    <label
                      htmlFor="memory-map-region-filter"
                      className="block text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500 mb-1"
                    >
                      Filter by State / Location
                    </label>
                    <select
                      id="memory-map-region-filter"
                      value={effectiveRegion}
                      onChange={(e) => setSelectedRegion(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="All">All States &amp; Locations</option>
                      {availableRegions.map((region) => (
                        <option key={region} value={region}>
                          {region}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between sm:justify-end gap-2">
                    <span className="text-xs text-stone-500">
                      <strong className="text-[#292521]">{filteredMemories.length}</strong>{' '}
                      {filteredMemories.length === 1 ? 'memory' : 'memories'} •{' '}
                      <strong className="text-[#292521]">{markerGroups.length}</strong>{' '}
                      {markerGroups.length === 1 ? 'pin' : 'pins'}
                    </span>
                    {hasAnyActiveFilter && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="text-xs font-semibold text-[#D93608] hover:text-[#B52800] px-2.5 py-1.5 rounded-lg bg-orange-50 border border-orange-200/80 cursor-pointer shrink-0"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Status Notification */}
            {statusMessage && (
              <StatusBanner
                message={statusMessage}
                onDismiss={() => setStatusMessage('')}
              />
            )}

            {memoriesError && (
              <StatusBanner
                message={memoriesError}
                variant="error"
                actionLabel="Retry Sync"
                onAction={refreshMemories}
                onDismiss={clearMemoriesError}
              />
            )}

            {isLoadingMemories && memories.length === 0 && (
              <div className="bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-xl px-4 py-2.5 text-xs text-stone-600 shadow-sm">
                Syncing your saved memories...
              </div>
            )}
          </div>
        </div>

        {/* Floating Memory Preview Card (Tablet & Desktop) */}
        {activePreview && (
          <div className="hidden md:block absolute top-20 right-16 z-[1045] max-w-[340px] w-full">
            {renderPreviewCard(false)}
          </div>
        )}

        {/* Bottom Floating Panels Toggle (Desktop & Tablet) */}
        {memories.length > 0 && (
          <div
            onClick={stopMapPropagation}
            className={`hidden md:flex items-center gap-2 absolute right-16 z-[1040] transition-all ${
              showDesktopPanels ? 'bottom-[218px]' : 'bottom-4'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowDesktopPanels((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E9E3D9] text-xs font-semibold text-[#292521] hover:border-[#D93608]/50 hover:text-[#D93608] shadow-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              <span>{showDesktopPanels ? 'Hide Journal Panels' : 'Show Journal Panels'}</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform ${showDesktopPanels ? '' : 'rotate-180'}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </button>
          </div>
        )}

        {/* Three Compact Bottom Floating Panels (Desktop & Tablet) */}
        {memories.length > 0 && showDesktopPanels && (
          <section
            aria-label="Travel memories dashboard panels"
            onClick={stopMapPropagation}
            onWheel={stopMapPropagation}
            className="hidden md:grid grid-cols-12 gap-3 lg:gap-4 absolute bottom-4 left-4 right-16 z-[1030] items-stretch"
          >
            {/* Panel A – Your Memories */}
            <div className="col-span-4 bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_14px_34px_-12px_rgba(41,37,33,0.2)] p-3.5 flex flex-col justify-between h-[196px] min-w-0">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F3EFE6] shrink-0">
                <h2 className="font-serif font-bold text-sm lg:text-base text-[#292521] truncate">
                  Your Memories
                </h2>
                <Link
                  to="/memories"
                  className="text-[11px] font-semibold text-[#D93608] hover:text-[#B52800] shrink-0 rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                >
                  View All →
                </Link>
              </div>

              {recentlyAddedMemories.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-stone-500 text-center px-2">
                  No memories match the active filter.
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto pt-2 space-y-1.5 pr-0.5">
                  {recentlyAddedMemories.map((memory) => {
                    const thumb = getFirstPhotoUrl(memory, photoUrls);
                    const isSelected = activePreview?.selectedMemory?.id === memory.id;
                    const hasCoords = Boolean(memoryCoordLookup.get(memory.id));
                    return (
                      <button
                        key={memory.id}
                        type="button"
                        onClick={() => handleSelectMemory(memory)}
                        className={`w-full text-left p-1.5 rounded-xl border transition-all flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                          isSelected
                            ? 'bg-orange-50/90 border-[#D93608]/60'
                            : 'bg-[#F8F6F1]/80 border-transparent hover:bg-[#F3EFE6] hover:border-[#E9E3D9]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#E9E3D9] shrink-0">
                          {thumb ? (
                            <img
                              src={getOptimizedPhotoUrl(thumb, 'thumbnail')}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#D93608] bg-white">
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                                />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#292521] truncate">
                            {memory.title}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {memory.locationName}
                            {!hasCoords ? ' • Unmapped' : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panel B – Travel Memories Summary */}
            <div className="col-span-4 bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_14px_34px_-12px_rgba(41,37,33,0.2)] p-3.5 lg:p-4 flex flex-col justify-between h-[196px] min-w-0">
              <div className="text-center space-y-0.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#D93608] block">
                  Personal Atlas
                </span>
                <h2 className="font-serif font-bold text-sm lg:text-base text-[#292521] tracking-tight truncate">
                  Your Journey, Your Memories
                </h2>
              </div>

              <div className="grid grid-cols-3 divide-x divide-[#E9E3D9] bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl py-2 px-1">
                <div className="text-center px-1 min-w-0">
                  <p className="font-serif font-bold text-base lg:text-lg text-[#292521] leading-none">
                    {summaryStats.totalMemories}
                  </p>
                  <p className="text-[9px] lg:text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-1 truncate">
                    Memories
                  </p>
                </div>
                <div className="text-center px-1 min-w-0">
                  <p className="font-serif font-bold text-base lg:text-lg text-[#D93608] leading-none">
                    {summaryStats.placesWithMemories}
                  </p>
                  <p className="text-[9px] lg:text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-1 truncate">
                    Places
                  </p>
                </div>
                <div className="text-center px-1 min-w-0">
                  <p className="font-serif font-bold text-base lg:text-lg text-[#292521] leading-none">
                    {summaryStats.totalPhotos}
                  </p>
                  <p className="text-[9px] lg:text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-1 truncate">
                    Photos
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/memories')}
                className={`${BTN_PRIMARY_CLASS} w-full !py-2 !text-xs`}
              >
                Explore My Memories
              </button>
            </div>

            {/* Panel C – Recently Visited */}
            <div className="col-span-4 bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-2xl shadow-[0_14px_34px_-12px_rgba(41,37,33,0.2)] p-3.5 flex flex-col justify-between h-[196px] min-w-0">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F3EFE6] shrink-0">
                <h2 className="font-serif font-bold text-sm lg:text-base text-[#292521] truncate">
                  Recently Visited
                </h2>
                <Link
                  to="/memory-timeline"
                  className="text-[11px] font-semibold text-[#D93608] hover:text-[#B52800] shrink-0 rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                >
                  Timeline →
                </Link>
              </div>

              {recentlyVisitedLocations.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-stone-500 text-center px-2">
                  No visited locations match the active filter.
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto pt-2 space-y-1.5 pr-0.5">
                  {recentlyVisitedLocations.map((memory) => {
                    const thumb = getFirstPhotoUrl(memory, photoUrls);
                    const isSelected = activePreview?.selectedMemory?.id === memory.id;
                    return (
                      <button
                        key={`recent-${memory.id}`}
                        type="button"
                        onClick={() => handleSelectMemory(memory)}
                        className={`w-full text-left p-1.5 rounded-xl border transition-all flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                          isSelected
                            ? 'bg-orange-50/90 border-[#D93608]/60'
                            : 'bg-[#F8F6F1]/80 border-transparent hover:bg-[#F3EFE6] hover:border-[#E9E3D9]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#E9E3D9] shrink-0">
                          {thumb ? (
                            <img
                              src={getOptimizedPhotoUrl(thumb, 'thumbnail')}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#D93608] bg-white">
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                                />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#292521] truncate">
                            {memory.locationName}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {formatMemoryDate(memory.visitDate)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Mobile Floating Bottom Bar & Collapsible Bottom Sheet */}
        {memories.length > 0 && !isMobileSheetOpen && (
          <div
            onClick={stopMapPropagation}
            className="md:hidden absolute bottom-4 left-3 right-3 z-[1050] flex items-center justify-between gap-2"
          >
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen(true)}
              className="flex-1 inline-flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E9E3D9] shadow-[0_12px_28px_-8px_rgba(41,37,33,0.28)] text-xs font-semibold text-[#292521] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              <span className="flex items-center gap-2 truncate">
                <span className="w-2 h-2 rounded-full bg-[#D93608] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {activePreview
                    ? activePreview.selectedMemory.title
                    : `Your Journey (${summaryStats.totalMemories} memories)`}
                </span>
              </span>
              <span className="text-[#D93608] shrink-0">Open ↑</span>
            </button>
          </div>
        )}

        {isMobileSheetOpen && (
          <div
            onClick={stopMapPropagation}
            className="md:hidden fixed inset-x-0 bottom-0 z-[1150] max-h-[76vh] bg-[#F8F6F1] border-t border-[#E9E3D9] rounded-t-3xl shadow-[0_-18px_40px_-12px_rgba(41,37,33,0.3)] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 bg-white border-b border-[#E9E3D9] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {[
                  { id: 'memories', label: 'Memories' },
                  { id: 'recent', label: 'Visited' },
                  { id: 'summary', label: 'Summary' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileSheetTab(tab.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      mobileSheetTab === tab.id
                        ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white'
                        : 'bg-[#F3EFE6] text-stone-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                aria-label="Close journal sheet"
                className="p-1.5 rounded-xl bg-[#F8F6F1] border border-[#E9E3D9] text-stone-600"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {activePreview && renderPreviewCard(true)}

              {mobileSheetTab === 'memories' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif font-bold text-sm text-[#292521]">
                      Your Memories
                    </h2>
                    <Link to="/memories" className="text-xs font-semibold text-[#D93608]">
                      View All →
                    </Link>
                  </div>
                  {recentlyAddedMemories.map((memory) => {
                    const thumb = getFirstPhotoUrl(memory, photoUrls);
                    return (
                      <button
                        key={`mob-${memory.id}`}
                        type="button"
                        onClick={() => handleSelectMemory(memory)}
                        className="w-full text-left p-2.5 rounded-xl bg-white border border-[#E9E3D9] flex items-center gap-3"
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F3EFE6] shrink-0">
                          {thumb ? (
                            <img
                              src={getOptimizedPhotoUrl(thumb, 'thumbnail')}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#D93608]">
                              📍
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#292521] truncate">
                            {memory.title}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {memory.locationName}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {mobileSheetTab === 'recent' && (
                <div className="space-y-2">
                  <h2 className="font-serif font-bold text-sm text-[#292521]">
                    Recently Visited
                  </h2>
                  {recentlyVisitedLocations.map((memory) => {
                    const thumb = getFirstPhotoUrl(memory, photoUrls);
                    return (
                      <button
                        key={`mob-recent-${memory.id}`}
                        type="button"
                        onClick={() => handleSelectMemory(memory)}
                        className="w-full text-left p-2.5 rounded-xl bg-white border border-[#E9E3D9] flex items-center gap-3"
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F3EFE6] shrink-0">
                          {thumb ? (
                            <img
                              src={getOptimizedPhotoUrl(thumb, 'thumbnail')}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#D93608]">
                              📅
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#292521] truncate">
                            {memory.locationName}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {formatMemoryDate(memory.visitDate)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {mobileSheetTab === 'summary' && (
                <div className="bg-white border border-[#E9E3D9] rounded-2xl p-4 space-y-3 text-center">
                  <h2 className="font-serif font-bold text-base text-[#292521]">
                    Your Journey, Your Memories
                  </h2>
                  <div className="grid grid-cols-3 divide-x divide-[#E9E3D9] bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl py-2.5">
                    <div>
                      <p className="font-serif font-bold text-lg text-[#292521]">
                        {summaryStats.totalMemories}
                      </p>
                      <p className="text-[10px] font-semibold uppercase text-stone-500">
                        Memories
                      </p>
                    </div>
                    <div>
                      <p className="font-serif font-bold text-lg text-[#D93608]">
                        {summaryStats.placesWithMemories}
                      </p>
                      <p className="text-[10px] font-semibold uppercase text-stone-500">
                        Places
                      </p>
                    </div>
                    <div>
                      <p className="font-serif font-bold text-lg text-[#292521]">
                        {summaryStats.totalPhotos}
                      </p>
                      <p className="text-[10px] font-semibold uppercase text-stone-500">
                        Photos
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/memories')}
                    className={`${BTN_PRIMARY_CLASS} w-full`}
                  >
                    Explore My Memories
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Empty State Floating Overlay when no saved memories exist at all */}
        {memories.length === 0 && (
          <div
            onClick={stopMapPropagation}
            className="absolute inset-x-0 bottom-6 z-[1040] pointer-events-none flex justify-center px-4"
          >
            <div className="pointer-events-auto bg-white/95 backdrop-blur-md border border-[#E9E3D9] rounded-3xl p-6 max-w-md w-full text-center shadow-[0_20px_50px_-20px_rgba(41,37,33,0.28)] space-y-3">
              <div className="w-11 h-11 rounded-full bg-[#F8F6F1] border border-[#E9E3D9] text-[#D93608] flex items-center justify-center mx-auto">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-bold font-serif text-[#292521] tracking-tight">
                Your Journey, Your Memories
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Select any destination on the India map to record your first memory and see photo pins appear across India.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className={`${BTN_PRIMARY_CLASS} w-full sm:w-auto`}
              >
                Explore India Map
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Shared Memory Details Modal */}
      {modalMemory && !editingMemory && (
        <MemoryDetailsModal
          memory={modalMemory}
          photoUrls={photoUrls}
          onClose={() => setModalMemory(null)}
          onEdit={(memory) => setEditingMemory(memory)}
          onDelete={handleDeleteMemory}
        />
      )}

      {/* Shared Add/Edit Memory Modal */}
      {editingMemory && (
        <AddMemoryModal
          location={{
            id: editingMemory.locationId,
            name: editingMemory.locationName,
            lat: editingMemory.lat,
            lng: editingMemory.lng,
          }}
          initialMemory={editingMemory}
          existingPhotoUrls={photoUrls}
          onClose={() => setEditingMemory(null)}
          onMemorySaved={handleMemorySaved}
        />
      )}
    </>
  );
};

export default MemoryMap;
