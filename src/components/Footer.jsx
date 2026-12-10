import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="bg-[#faf9f6] border-t border-stone-200/90 py-10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center md:items-start gap-6">
          <div className="text-center md:text-left">
            <Link
              to="/"
              className="text-xl font-bold font-serif text-stone-800 tracking-tight hover:text-orange-900 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              TravelMap India
            </Link>
            <p className="mt-1.5 text-stone-500 text-sm">
              Your memories, mapped across India.
            </p>
          </div>

          <nav
            aria-label="Footer"
            className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium text-stone-600"
          >
            <Link
              to="/memories"
              className="hover:text-orange-700 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              Memories
            </Link>
            <Link
              to="/memory-assistant"
              className="hover:text-orange-700 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              Memory Assistant
            </Link>
            <Link
              to="/premium"
              className="hover:text-orange-700 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              TravelMap Plus
            </Link>
            <Link
              to="/about"
              className="hover:text-orange-700 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              About
            </Link>
          </nav>
        </div>

        <div className="mt-8 pt-6 border-t border-stone-200/70 text-center text-xs text-stone-400">
          &copy; {new Date().getFullYear()} TravelMap India. All rights reserved.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
