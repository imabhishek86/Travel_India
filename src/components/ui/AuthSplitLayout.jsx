import React from 'react';
import { Link } from 'react-router-dom';
import tajMahalImg from '../../assets/taj-mahal.jpg';
import keralaImg from '../../assets/kerala-backwaters.jpg';
import himalayasImg from '../../assets/himalayas-dusk.jpg';
import rajasthanImg from '../../assets/travel-journal-hero.jpg';

const COLLAGE_DESTINATIONS = [
  {
    src: tajMahalImg,
    alt: 'Taj Mahal in Agra glowing at sunrise with reflecting pool',
    label: 'Taj Mahal, Agra',
  },
  {
    src: keralaImg,
    alt: 'Kerala backwaters houseboat gliding along palm-lined waterways at golden hour',
    label: 'Kerala Backwaters',
  },
  {
    src: himalayasImg,
    alt: 'Snow-capped Himalayan peaks catching warm alpenglow over a valley',
    label: 'Himalayan Mountains',
  },
  {
    src: rajasthanImg,
    alt: 'Carved sandstone arches overlooking Udaipur lake palace in Rajasthan',
    label: 'Rajasthan Forts',
  },
];

const JOURNEY_HIGHLIGHTS = [
  {
    text: 'Your personal travel journal.',
    icon: (
      <svg className="w-4 h-4 text-[#D93608] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
        />
      </svg>
    ),
  },
  {
    text: 'Memories saved in one place.',
    icon: (
      <svg className="w-4 h-4 text-[#D93608] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
        />
      </svg>
    ),
  },
  {
    text: 'Explore your visited destinations.',
    icon: (
      <svg className="w-4 h-4 text-[#D93608] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
        />
      </svg>
    ),
  },
];

const AuthSplitLayout = ({
  heroHeading = 'Every Journey Has a Story.',
  heroDescription = 'Your personal space to preserve travel memories, explore destinations and relive every adventure.',
  formEyebrow,
  formTitle,
  formDescription,
  topSwitchPrompt,
  topSwitchLabel,
  topSwitchTo,
  children,
}) => {
  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#292521] flex flex-col">
      {/* Minimal Authentication Header */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-3 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 group rounded-xl px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] whitespace-nowrap"
        >
          <span
            className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#E64A19] to-[#C92D00] text-white flex items-center justify-center shadow-2xs group-hover:from-[#D93608] group-hover:to-[#B52800] transition-all"
            aria-hidden="true"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
              />
            </svg>
          </span>
          <span className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight group-hover:text-[#C92D00] transition-colors">
            TravelMap India
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
          {topSwitchPrompt && (
            <span className="hidden sm:inline text-stone-600">{topSwitchPrompt}</span>
          )}
          <Link
            to={topSwitchTo}
            className="inline-flex items-center px-3.5 py-1.5 rounded-xl font-semibold text-[#C92D00] bg-white border border-[#E9E3D9] hover:border-[#D93608]/50 hover:bg-orange-50/70 transition-colors whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
          >
            {topSwitchLabel}
          </Link>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="flex-grow flex items-center justify-center px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
        <div className="w-full max-w-6xl rounded-[28px] bg-white border border-[#E9E3D9] shadow-[0_22px_55px_-22px_rgba(41,37,33,0.14)] overflow-hidden flex flex-col lg:flex-row">
          {/* LEFT SECTION (52% Desktop): Warm Travel Photography Collage */}
          <aside
            aria-label="TravelMap India Destinations"
            className="hidden lg:flex lg:w-[52%] flex-col justify-between gap-7 p-8 xl:p-10 bg-[#F3EFE6] border-r border-[#E9E3D9]"
          >
            {/* Brand Eyebrow */}
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-[#E9E3D9] text-xs font-semibold tracking-wide text-[#C92D00]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D93608]" aria-hidden="true" />
                TravelMap India
              </span>
              <span className="text-[11px] uppercase tracking-[0.14em] text-stone-500 font-semibold">
                India Travel Journal
              </span>
            </div>

            {/* 4-Photo Destination Collage */}
            <div className="grid grid-cols-2 gap-3.5">
              {COLLAGE_DESTINATIONS.map((item) => (
                <figure
                  key={item.label}
                  className="relative rounded-2xl overflow-hidden border border-[#E9E3D9] aspect-[4/3] bg-[#E9E3D9] shadow-2xs group"
                >
                  <img
                    src={item.src}
                    alt={item.alt}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#292521]/80 via-[#292521]/15 to-transparent"
                    aria-hidden="true"
                  />
                  <figcaption className="absolute bottom-2.5 left-3 right-3 text-xs font-medium text-[#F8F6F1] truncate">
                    {item.label}
                  </figcaption>
                </figure>
              ))}
            </div>

            {/* Story Copy & Highlights */}
            <div className="space-y-4">
              <div className="space-y-2">
                <h2 className="text-3xl xl:text-[34px] font-bold font-serif text-[#292521] tracking-tight leading-[1.15]">
                  {heroHeading}
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed max-w-lg">
                  {heroDescription}
                </p>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {JOURNEY_HIGHLIGHTS.map((highlight) => (
                  <li
                    key={highlight.text}
                    className="flex items-start gap-2 rounded-xl bg-white/85 border border-[#E9E3D9] px-3 py-2.5 text-xs text-[#292521] leading-snug shadow-2xs"
                  >
                    <span className="mt-0.5">{highlight.icon}</span>
                    <span>{highlight.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* RIGHT SECTION (48% Desktop): Form Card */}
          <section className="w-full lg:w-[48%] p-5 sm:p-8 xl:p-10 flex flex-col justify-center bg-gradient-to-b from-white to-[#FAF8F4]">
            {/* Compact Mobile Brand Header */}
            <div className="lg:hidden mb-5 pb-4 border-b border-[#E9E3D9] space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#D93608]">
                TravelMap India
              </span>
              <p className="text-lg font-bold font-serif text-[#292521] tracking-tight">
                {heroHeading}
              </p>
            </div>

            <div className="w-full max-w-md mx-auto bg-white border border-[#E9E3D9] rounded-2xl p-6 sm:p-8 shadow-[0_12px_32px_-16px_rgba(41,37,33,0.12)]">
              <div className="mb-6 space-y-1.5">
                {formEyebrow && (
                  <span className="text-[#D93608] text-[11px] font-bold uppercase tracking-[0.15em] block">
                    {formEyebrow}
                  </span>
                )}
                <h1 className="text-2xl sm:text-3xl font-bold font-serif text-[#292521] tracking-tight">
                  {formTitle}
                </h1>
                {formDescription && (
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {formDescription}
                  </p>
                )}
              </div>

              {children}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default AuthSplitLayout;
