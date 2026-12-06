import React, { useState, useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';

const getDesktopNavClass = ({ isActive }) =>
  `whitespace-nowrap transition-colors font-medium text-xs lg:text-sm rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
    isActive ? 'text-orange-700 font-semibold' : 'text-stone-600 hover:text-orange-700'
  }`;

const getMobileNavClass = ({ isActive }) =>
  `block px-3 py-2 rounded-lg text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
    isActive
      ? 'text-orange-800 bg-orange-50/90 font-semibold'
      : 'text-stone-700 hover:text-orange-700 hover:bg-orange-50'
  }`;

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  return (
    <header className="bg-[#faf9f6] border-b border-stone-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center gap-3">
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center">
            <Link
              to="/"
              className="text-lg lg:text-2xl font-bold font-serif text-stone-800 tracking-tight hover:text-orange-900 transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 whitespace-nowrap"
            >
              TravelMap India
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-2.5 lg:gap-5">
            <NavLink to="/" end className={getDesktopNavClass}>Home</NavLink>
            <NavLink to="/timeline" className={getDesktopNavClass}>Timeline</NavLink>
            <NavLink to="/timeline" className={getDesktopNavClass}>My Travels</NavLink>
            <NavLink to="/memories" className={getDesktopNavClass}>Memories</NavLink>
            <NavLink to="/premium" className={getDesktopNavClass}>TravelMap Plus</NavLink>
            <NavLink to="/payment-history" className={getDesktopNavClass}>Payment History</NavLink>
            <a
              href="#"
              className="whitespace-nowrap text-stone-600 hover:text-orange-700 transition-colors font-medium text-xs lg:text-sm rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              About
            </a>
            <button
              type="button"
              className="whitespace-nowrap bg-orange-700 hover:bg-orange-800 text-white px-3 lg:px-5 py-2 rounded-lg text-xs lg:text-sm font-medium transition-all shadow-sm hover:shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Add Memory
            </button>
          </nav>

          {/* Mobile menu button */}
          <div className="flex items-center md:hidden">
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="text-stone-600 hover:text-orange-700 p-2 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                {isMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile Navigation"
          className="md:hidden bg-[#faf9f6] border-t border-stone-200 px-4 pt-2 pb-4 space-y-1 shadow-lg absolute w-full z-50"
        >
          <NavLink to="/" end onClick={() => setIsMenuOpen(false)} className={getMobileNavClass}>Home</NavLink>
          <NavLink to="/timeline" onClick={() => setIsMenuOpen(false)} className={getMobileNavClass}>Timeline</NavLink>
          <NavLink to="/timeline" onClick={() => setIsMenuOpen(false)} className={getMobileNavClass}>My Travels</NavLink>
          <NavLink to="/memories" onClick={() => setIsMenuOpen(false)} className={getMobileNavClass}>Memories</NavLink>
          <NavLink to="/premium" onClick={() => setIsMenuOpen(false)} className={getMobileNavClass}>TravelMap Plus</NavLink>
          <NavLink to="/payment-history" onClick={() => setIsMenuOpen(false)} className={getMobileNavClass}>Payment History</NavLink>
          <a
            href="#"
            onClick={() => setIsMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-base font-medium text-stone-700 hover:text-orange-700 hover:bg-orange-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            About
          </a>
          <div className="px-3 pt-3 pb-1">
            <button
              type="button"
              className="w-full bg-orange-700 hover:bg-orange-800 text-white px-4 py-2.5 rounded-xl font-medium transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Add Memory
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};

export default Header;
