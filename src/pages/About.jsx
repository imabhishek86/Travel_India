import React from 'react';
import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../components/ui/Buttons';
import himalayasImg from '../assets/himalayas-dusk.jpg';
import keralaImg from '../assets/kerala-backwaters.jpg';
import tajMahalImg from '../assets/taj-mahal.jpg';
import {
  BADGE_ACCENT_CLASS,
  CARD_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_WIDE_CLASS,
} from '../styles/designTokens';

const PILLARS = [
  {
    title: 'Interactive India Cartography',
    description:
      'Explore destinations across India, pin places you have visited, and inspect coordinates and trip notes in one calm atlas.',
    to: '/',
    cta: 'Open India Map',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
        />
      </svg>
    ),
  },
  {
    title: 'Personal Travel Journal',
    description:
      'Capture stories, visit dates, and photography in your Memories Gallery, Editorial Memory Timeline, and Memory Map.',
    to: '/memories',
    cta: 'Browse Memories',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
        />
      </svg>
    ),
  },
  {
    title: 'Thoughtful Insights & Assistant',
    description:
      'Track visited states, monthly travel rhythms, and ask questions about your own saved trips with the Memory Assistant.',
    to: '/memory-insights',
    cta: 'View Insights',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
        />
      </svg>
    ),
  },
];

const About = () => {
  return (
    <main className="w-full flex-grow bg-[#F8F6F1] text-[#292521]">
      {/* Cinematic Story Hero */}
      <section
        aria-label="About TravelMap India"
        className="relative w-full min-h-[380px] sm:min-h-[440px] flex items-center overflow-hidden bg-[#292521]"
      >
        <img
          src={himalayasImg}
          alt="Snow-capped Himalayan peaks catching warm alpenglow over a valley"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1c1713]/85 via-[#292521]/45 to-[#1c1713]/45"
          aria-hidden="true"
        />
        <div
          className="hidden sm:block absolute inset-0 bg-gradient-to-r from-[#1c1713]/75 via-[#292521]/30 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-14 sm:py-20">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-100">
              Our Philosophy
            </span>
            <h1 className="font-serif font-bold text-3xl sm:text-5xl text-white tracking-tight leading-[1.1]">
              A Calm Sanctuary for Your Journeys Across India.
            </h1>
            <p className="text-sm sm:text-lg text-stone-200 leading-relaxed max-w-xl">
              TravelMap India was created for travelers who want to remember every monument, mountain pass, and coastal sunset without social noise.
            </p>
          </div>
        </div>
      </section>

      <div className={`${CONTAINER_WIDE_CLASS} space-y-12`}>
        {/* Brand Storytelling Split Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em] block">
              Why We Built TravelMap India
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif text-[#292521] tracking-tight leading-snug">
              Built for slow reflection, not noisy feeds
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              TravelMap India pairs an interactive atlas of India with a dedicated personal travel journal. Whether you are logging a heritage walk through Jaipur, a quiet houseboat morning in Kerala, or a winter evening in Shimla, every memory stays organized by place, date, and visual story.
            </p>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              Your destinations, timelines, photographs, and insights live together in one serene, map-centered workspace designed to age gracefully with every mile you travel.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <PrimaryButton to="/">Explore India Map →</PrimaryButton>
              <SecondaryButton to="/my-travels">Open My Travels</SecondaryButton>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <figure className="rounded-2xl overflow-hidden border border-[#E9E3D9] aspect-[4/5] shadow-[0_14px_32px_-16px_rgba(41,37,33,0.18)]">
              <img
                src={tajMahalImg}
                alt="Taj Mahal in Agra glowing at sunrise with reflecting pool"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </figure>
            <figure className="rounded-2xl overflow-hidden border border-[#E9E3D9] aspect-[4/5] mt-6 shadow-[0_14px_32px_-16px_rgba(41,37,33,0.18)]">
              <img
                src={keralaImg}
                alt="Kerala backwaters houseboat gliding along palm-lined waterways at golden hour"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </figure>
          </div>
        </section>

        {/* Features Overview */}
        <section aria-labelledby="about-features-heading" className="space-y-6">
          <div className="space-y-1.5 max-w-2xl">
            <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em] block">
              Platform Capabilities
            </span>
            <h2
              id="about-features-heading"
              className="text-2xl sm:text-3xl font-bold font-serif text-[#292521] tracking-tight"
            >
              Everything Your Travel Journal Needs
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PILLARS.map((item) => (
              <article
                key={item.title}
                className={`${CARD_INTERACTIVE_CLASS} p-6 flex flex-col justify-between gap-5`}
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F8F6F1] border border-[#E9E3D9] text-[#D93608] flex items-center justify-center">
                    {item.icon}
                  </div>
                  <h3 className="text-lg font-bold font-serif text-[#292521] tracking-tight">
                    {item.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <Link
                  to={item.to}
                  className="text-xs font-semibold text-[#D93608] hover:text-[#B52800] inline-flex items-center gap-1 transition-colors"
                >
                  <span>{item.cta}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </article>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className={`${CARD_CLASS} p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          <div className="space-y-1">
            <span className={BADGE_ACCENT_CLASS}>Begin Exploring</span>
            <h2 className="text-xl font-bold font-serif text-[#292521] pt-1">
              Start mapping your next memory across India
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              Pin a destination on the interactive map or revisit your saved stories in the Memories Gallery.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <PrimaryButton to="/">Open India Map</PrimaryButton>
            <SecondaryButton to="/memories">View Memories</SecondaryButton>
          </div>
        </section>
      </div>
    </main>
  );
};

export default About;
