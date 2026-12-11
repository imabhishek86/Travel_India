import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const PRIMARY_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/timeline', label: 'Timeline' },
  { to: '/my-travels', label: 'My Travels' },
  { to: '/memories', label: 'Memories' },
];

const EXPLORE_NAV_ITEMS = [
  {
    to: '/memory-timeline',
    label: 'Memory Timeline',
    description: 'Chronological stories by year & month',
  },
  {
    to: '/memory-map',
    label: 'Memory Map',
    description: 'Pinned journeys across India',
  },
  {
    to: '/memory-insights',
    label: 'Memory Insights',
    description: 'Travel trends & location stats',
  },
  {
    to: '/memory-assistant',
    label: 'Memory Assistant',
    description: 'Ask questions about saved trips',
  },
  {
    to: '/payment-history',
    label: 'Payment History',
    description: 'Demo TravelMap Plus receipts',
  },
  {
    to: '/about',
    label: 'About',
    description: 'Our travel journal philosophy',
  },
];

const getDesktopNavClass = (isHeroOverlay) => ({ isActive }) =>
  `whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
    isHeroOverlay
      ? `focus-visible:ring-white ${
          isActive
            ? 'text-white bg-white/20 font-semibold'
            : 'text-white/90 hover:text-white hover:bg-white/15'
        }`
      : `focus-visible:ring-[#D93608] ${
          isActive
            ? 'text-[#C92D00] bg-orange-50/90 font-semibold'
            : 'text-stone-600 hover:text-[#292521] hover:bg-[#F3EFE6]/80'
        }`
  }`;

const getMobileNavClass = ({ isActive }) =>
  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
    isActive
      ? 'text-[#C92D00] bg-orange-50 font-semibold'
      : 'text-[#292521] hover:bg-[#F3EFE6]/80'
  }`;

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading, logout } = useAuth();

  const [openMenu, setOpenMenu] = useState({ type: null, path: '' });
  const [isMobileExploreOpen, setIsMobileExploreOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 40 : false
  );

  const isHome = location.pathname === '/';
  const isHeroOverlay = isHome && !isScrolled;
  const desktopNavClass = getDesktopNavClass(isHeroOverlay);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const isExploreOpen = openMenu.type === 'explore' && openMenu.path === location.pathname;
  const isUserMenuOpen = openMenu.type === 'user' && openMenu.path === location.pathname;
  const isMobileMenuOpen = openMenu.type === 'mobile' && openMenu.path === location.pathname;

  const toggleMenu = (type) => {
    setOpenMenu((prev) =>
      prev.type === type && prev.path === location.pathname
        ? { type: null, path: '' }
        : { type, path: location.pathname }
    );
  };

  const closeAllMenus = () => {
    setOpenMenu({ type: null, path: '' });
  };

  const headerRef = useRef(null);
  const exploreContainerRef = useRef(null);
  const exploreTriggerRef = useRef(null);
  const userMenuContainerRef = useRef(null);
  const userMenuTriggerRef = useRef(null);

  const isExploreRouteActive = EXPLORE_NAV_ITEMS.some((item) =>
    location.pathname.startsWith(item.to)
  );

  // Close menus on outside click & Escape key
  useEffect(() => {
    const handlePointerDown = (event) => {
      if (
        isExploreOpen &&
        exploreContainerRef.current &&
        !exploreContainerRef.current.contains(event.target)
      ) {
        setOpenMenu({ type: null, path: '' });
      }

      if (
        isUserMenuOpen &&
        userMenuContainerRef.current &&
        !userMenuContainerRef.current.contains(event.target)
      ) {
        setOpenMenu({ type: null, path: '' });
      }

      if (
        isMobileMenuOpen &&
        headerRef.current &&
        !headerRef.current.contains(event.target)
      ) {
        setOpenMenu({ type: null, path: '' });
      }
    };

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (isExploreOpen) {
        setOpenMenu({ type: null, path: '' });
        exploreTriggerRef.current?.focus();
      }
      if (isUserMenuOpen) {
        setOpenMenu({ type: null, path: '' });
        userMenuTriggerRef.current?.focus();
      }
      if (isMobileMenuOpen) {
        setOpenMenu({ type: null, path: '' });
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExploreOpen, isUserMenuOpen, isMobileMenuOpen]);

  const handleExploreKeyDown = (event) => {
    if (!isExploreOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpenMenu({ type: 'explore', path: location.pathname });
      }
      return;
    }

    const menuItems = Array.from(
      exploreContainerRef.current?.querySelectorAll('[role="menuitem"]') || []
    );
    if (menuItems.length === 0) return;

    const currentIndex = menuItems.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % menuItems.length;
      menuItems[nextIndex]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIndex =
        currentIndex <= 0 ? menuItems.length - 1 : currentIndex - 1;
      menuItems[prevIndex]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      menuItems[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      menuItems[menuItems.length - 1]?.focus();
    }
  };

  const handleLogout = async () => {
    closeAllMenus();
    await logout();
    navigate('/login');
  };

  const handleAddMemoryClick = () => {
    closeAllMenus();
    if (location.pathname !== '/') {
      navigate('/');
      return;
    }
    const exploreEl = document.getElementById('explore-india');
    if (exploreEl && typeof exploreEl.scrollIntoView === 'function') {
      exploreEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const searchInput = document.querySelector('input[aria-label="Search a city or place in India"]');
    if (searchInput && typeof searchInput.focus === 'function') {
      setTimeout(() => searchInput.focus({ preventScroll: true }), 250);
    }
  };

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'Profile';
  const avatarInitial = user?.name ? user.name.trim().charAt(0).toUpperCase() : 'T';

  return (
    <header
      ref={headerRef}
      className={`${
        isHome ? 'fixed top-0 left-0 right-0' : 'sticky top-0 w-full'
      } z-[1200] transition-all duration-300 ${
        isHeroOverlay
          ? 'bg-gradient-to-b from-[#292521]/70 via-[#292521]/35 to-transparent border-b border-white/15'
          : 'bg-[#F8F6F1]/95 backdrop-blur-md border-b border-[#E9E3D9] shadow-[0_6px_24px_-12px_rgba(41,37,33,0.14)]'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-3">
          {/* LEFT: Brand */}
          <div className="flex items-center shrink-0">
            <Link
              to="/"
              className={`inline-flex items-center gap-2 group rounded-lg px-1 py-1 focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap ${
                isHeroOverlay ? 'focus-visible:ring-white' : 'focus-visible:ring-[#D93608]'
              }`}
            >
              <span
                className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#E64A19] to-[#C92D00] text-white flex items-center justify-center shadow-2xs group-hover:from-[#D93608] group-hover:to-[#B52800] transition-all"
                aria-hidden="true"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                  />
                </svg>
              </span>
              <span
                className={`text-base xl:text-lg font-bold font-serif tracking-tight transition-colors ${
                  isHeroOverlay
                    ? 'text-white group-hover:text-orange-100'
                    : 'text-[#292521] group-hover:text-[#C92D00]'
                }`}
              >
                TravelMap India
              </span>
            </Link>
          </div>

          {/* CENTER: Primary Desktop Navigation + Explore Dropdown */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center justify-center gap-1 xl:gap-1.5"
          >
            {PRIMARY_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={Boolean(item.end)}
                className={desktopNavClass}
              >
                {item.label}
              </NavLink>
            ))}

            {/* Explore Dropdown */}
            <div
              ref={exploreContainerRef}
              className="relative"
              onKeyDown={handleExploreKeyDown}
            >
              <button
                ref={exploreTriggerRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={isExploreOpen}
                aria-controls="desktop-explore-menu"
                onClick={() => toggleMenu('explore')}
                className={`inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                  isHeroOverlay
                    ? `focus-visible:ring-white ${
                        isExploreOpen || isExploreRouteActive
                          ? 'text-white bg-white/20 font-semibold'
                          : 'text-white/90 hover:text-white hover:bg-white/15'
                      }`
                    : `focus-visible:ring-[#D93608] ${
                        isExploreOpen || isExploreRouteActive
                          ? 'text-[#C92D00] bg-orange-50/90 font-semibold'
                          : 'text-stone-600 hover:text-[#292521] hover:bg-[#F3EFE6]/80'
                      }`
                }`}
              >
                <span>Explore</span>
                <svg
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isExploreOpen ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              {isExploreOpen && (
                <div
                  id="desktop-explore-menu"
                  role="menu"
                  aria-label="Explore TravelMap India"
                  className="tm-dropdown-enter absolute left-1/2 -translate-x-1/2 mt-2.5 w-72 bg-white border border-[#E9E3D9] rounded-2xl shadow-[0_18px_40px_-12px_rgba(41,37,33,0.16)] p-2 z-[1300]"
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400">
                    Journal Tools & Pages
                  </div>
                  <div className="space-y-0.5">
                    {EXPLORE_NAV_ITEMS.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        onClick={closeAllMenus}
                        className={({ isActive }) =>
                          `block px-3 py-2 rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                            isActive
                              ? 'bg-orange-50/90 text-[#C92D00]'
                              : 'text-[#292521] hover:bg-[#F8F6F1] hover:text-[#292521]'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className={`text-sm ${isActive ? 'font-semibold' : 'font-medium'}`}>
                                {item.label}
                              </p>
                              <p className="text-[11px] text-stone-500 mt-0.5">
                                {item.description}
                              </p>
                            </div>
                            {isActive && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#D93608] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        )}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* RIGHT: Plus, User / Auth, Primary CTA */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <NavLink
              to="/premium"
              className={({ isActive }) =>
                `whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                  isHeroOverlay
                    ? `focus-visible:ring-white ${
                        isActive
                          ? 'text-white bg-white/20 font-semibold'
                          : 'text-white/90 hover:text-white hover:bg-white/15'
                      }`
                    : `focus-visible:ring-[#D93608] ${
                        isActive
                          ? 'text-[#C92D00] bg-orange-50 font-semibold'
                          : 'text-stone-600 hover:text-[#C92D00] hover:bg-orange-50/60'
                      }`
                }`
              }
            >
              TravelMap Plus
            </NavLink>

            {!isLoading && (
              <div
                className={`flex items-center gap-1.5 pl-2 border-l ${
                  isHeroOverlay ? 'border-white/25' : 'border-[#E9E3D9]'
                }`}
              >
                {isAuthenticated ? (
                  <div ref={userMenuContainerRef} className="relative">
                    <button
                      ref={userMenuTriggerRef}
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={isUserMenuOpen}
                      aria-controls="desktop-user-menu"
                      onClick={() => toggleMenu('user')}
                      className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full border text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                        isHeroOverlay
                          ? 'border-white/30 bg-white/15 text-white hover:bg-white/25 focus-visible:ring-white'
                          : 'border-[#E9E3D9] bg-white hover:border-[#D93608]/40 text-[#292521] focus-visible:ring-[#D93608]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full bg-orange-100 text-[#C92D00] text-[11px] font-bold flex items-center justify-center"
                        aria-hidden="true"
                      >
                        {avatarInitial}
                      </span>
                      <span className="max-w-[85px] truncate">{firstName}</span>
                      <svg
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          isHeroOverlay ? 'text-white/80' : 'text-stone-400'
                        } ${isUserMenuOpen ? 'rotate-180' : ''}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                      </svg>
                    </button>

                    {isUserMenuOpen && (
                      <div
                        id="desktop-user-menu"
                        role="menu"
                        aria-label="User account"
                        className="tm-dropdown-enter absolute right-0 mt-2 w-52 bg-white border border-[#E9E3D9] rounded-2xl shadow-[0_18px_40px_-12px_rgba(41,37,33,0.16)] p-1.5 z-[1300]"
                      >
                        <div className="px-3 py-2 border-b border-[#F3EFE6] mb-1">
                          <p className="text-xs font-semibold text-[#292521] truncate">
                            {user?.name}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {user?.email}
                          </p>
                        </div>
                        <NavLink
                          to="/profile"
                          role="menuitem"
                          onClick={closeAllMenus}
                          className={({ isActive }) =>
                            `block px-3 py-2 rounded-xl text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                              isActive
                                ? 'bg-orange-50 text-[#C92D00] font-semibold'
                                : 'text-[#292521] hover:bg-[#F8F6F1]'
                            }`
                          }
                        >
                          Profile
                        </NavLink>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full text-left px-3 py-2 rounded-xl text-sm text-[#292521] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                        >
                          Logout
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <NavLink to="/login" className={desktopNavClass}>
                      Login
                    </NavLink>
                    <NavLink
                      to="/register"
                      className={({ isActive }) =>
                        `whitespace-nowrap px-2.5 py-1.5 rounded-lg text-[13px] font-medium border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                          isHeroOverlay
                            ? `focus-visible:ring-white ${
                                isActive
                                  ? 'bg-white text-[#292521] border-white font-semibold'
                                  : 'bg-white/15 border-white/30 text-white hover:bg-white/25'
                              }`
                            : `focus-visible:ring-[#D93608] ${
                                isActive
                                  ? 'bg-orange-50 border-[#D93608]/50 text-[#C92D00] font-semibold'
                                  : 'bg-white border-[#E9E3D9] text-[#292521] hover:border-[#D93608]/50 hover:text-[#C92D00]'
                              }`
                        }`
                      }
                    >
                      Register
                    </NavLink>
                  </>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleAddMemoryClick}
              className="whitespace-nowrap bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] text-white px-3.5 py-1.5 rounded-xl text-[13px] font-semibold transition-all duration-150 shadow-xs hover:shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
            >
              + Add Memory
            </button>
          </div>

          {/* Mobile / Tablet Hamburger Button */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={handleAddMemoryClick}
              className="bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              + Add
            </button>

            <button
              type="button"
              onClick={() => toggleMenu('mobile')}
              className={`p-2 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                isHeroOverlay
                  ? 'text-white hover:bg-white/15 focus-visible:ring-white'
                  : 'text-stone-700 hover:text-[#C92D00] hover:bg-[#F3EFE6] focus-visible:ring-[#D93608]'
              }`}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                {isMobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile / Tablet Slide-Down Drawer */}
      {isMobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile Navigation"
          className="tm-dropdown-enter lg:hidden bg-[#F8F6F1] border-t border-[#E9E3D9] shadow-xl absolute left-0 right-0 max-h-[calc(100vh-4rem)] overflow-y-auto z-[1250]"
        >
          <div className="px-4 py-4 space-y-2 max-w-2xl mx-auto">
            <div className="space-y-1">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={Boolean(item.end)}
                  onClick={closeAllMenus}
                  className={getMobileNavClass}
                >
                  {item.label}
                </NavLink>
              ))}

              <NavLink
                to="/premium"
                onClick={closeAllMenus}
                className={getMobileNavClass}
              >
                TravelMap Plus
              </NavLink>
            </div>

            {/* Expandable Explore Group */}
            <div className="pt-1 border-t border-[#E9E3D9]">
              <button
                type="button"
                aria-expanded={isMobileExploreOpen}
                aria-controls="mobile-explore-group"
                onClick={() => setIsMobileExploreOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                  isExploreRouteActive
                    ? 'text-[#C92D00] bg-orange-50/80 font-semibold'
                    : 'text-[#292521] hover:bg-[#F3EFE6]/80'
                }`}
              >
                <span>Explore</span>
                <svg
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isMobileExploreOpen ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              {isMobileExploreOpen && (
                <div
                  id="mobile-explore-group"
                  className="mt-1 pl-3 ml-3 border-l border-[#E9E3D9] space-y-1"
                >
                  {EXPLORE_NAV_ITEMS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={closeAllMenus}
                      className={getMobileNavClass}
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>

            {/* Account & Primary CTA */}
            <div className="pt-3 border-t border-[#E9E3D9] space-y-2.5">
              {!isLoading && (
                <div className="space-y-1">
                  {isAuthenticated ? (
                    <>
                      <NavLink
                        to="/profile"
                        onClick={closeAllMenus}
                        className={getMobileNavClass}
                      >
                        <span>Profile ({firstName})</span>
                      </NavLink>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#292521] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        Logout
                      </button>
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <NavLink
                        to="/login"
                        onClick={closeAllMenus}
                        className="text-center px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:border-[#d6cdc0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        Login
                      </NavLink>
                      <NavLink
                        to="/register"
                        onClick={closeAllMenus}
                        className="text-center px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#C92D00] bg-orange-50 border border-orange-200 hover:bg-orange-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        Register
                      </NavLink>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleAddMemoryClick}
                className="w-full bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
              >
                + Add Memory
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
};

export default Header;
