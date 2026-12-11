import React from 'react';
import { Link } from 'react-router-dom';

const FOOTER_LINKS = [
  { to: '/memories', label: 'Memories' },
  { to: '/memory-assistant', label: 'Memory Assistant' },
  { to: '/premium', label: 'TravelMap Plus' },
  { to: '/about', label: 'About' },
];

const Footer = () => {
  return (
    <footer className="bg-[#F8F6F1] border-t border-[#E9E3D9] py-10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center md:items-start gap-6">
          <div className="text-center md:text-left">
            <Link
              to="/"
              className="inline-flex items-center gap-2 group rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              <span
                className="w-6 h-6 rounded-md bg-gradient-to-br from-[#E64A19] to-[#C92D00] text-white flex items-center justify-center shadow-2xs"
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
              <span className="text-xl font-bold font-serif text-[#292521] tracking-tight group-hover:text-[#C92D00] transition-colors">
                TravelMap India
              </span>
            </Link>
            <p className="mt-1.5 text-stone-500 text-sm">
              Your memories, mapped across India.
            </p>
          </div>

          <nav
            aria-label="Footer"
            className="flex flex-wrap justify-center md:justify-end gap-x-5 gap-y-2 text-sm font-medium text-stone-600"
          >
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="hover:text-[#D93608] transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E9E3D9]/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-400">
          <span>&copy; {new Date().getFullYear()} TravelMap India. All rights reserved.</span>
          <span>Personal India Travel Journal &amp; Interactive Atlas</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
