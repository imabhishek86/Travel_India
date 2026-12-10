import React from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import {
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  CARD_CLASS,
  CONTAINER_NARROW_CLASS,
} from '../styles/designTokens';

const PILLARS = [
  {
    title: 'Interactive India Cartography',
    description:
      'Explore destinations across India, bookmark places you have visited, and inspect coordinates and trip notes in one place.',
  },
  {
    title: 'Personal Travel Journal',
    description:
      'Capture stories, visit dates, and photography in your Memories Gallery, Memory Timeline, and Memory Map.',
  },
  {
    title: 'Thoughtful Insights & Search',
    description:
      'Track visited states, monthly patterns, and query your own saved memories with the rule-based Memory Assistant.',
  },
];

const About = () => {
  return (
    <main className={CONTAINER_NARROW_CLASS}>
        <PageHeader
          eyebrow="Our Story"
          title="About TravelMap India"
          description="A calm, personal travel journal designed to help you remember every journey, landmark, and story across India."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-map', label: 'Memory Map' },
          ]}
        />

        <div className="space-y-8">
          <section className={`${CARD_CLASS} p-6 sm:p-8 space-y-4`}>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight">
              Built for slow reflection, not noisy feeds
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              TravelMap India pairs a clean interactive map of India with a dedicated personal journal. Whether you are logging a weekend heritage walk in Jaipur or a coastal road trip in Kerala, every entry stays organized by place, date, and visual memory.
            </p>
          </section>

          <section aria-label="Core Features" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {PILLARS.map((item) => (
              <article key={item.title} className={`${CARD_CLASS} p-5 space-y-2`}>
                <h3 className="text-base font-bold font-serif text-stone-800 tracking-tight">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  {item.description}
                </p>
              </article>
            ))}
          </section>

          <section className={`${CARD_CLASS} p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
            <div>
              <h2 className="text-lg font-bold font-serif text-stone-800">
                Start mapping your next memory
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-1">
                Explore the India map or browse your chronological travel journal.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link to="/" className={BTN_PRIMARY_CLASS}>
                Open India Map
              </Link>
              <Link to="/memories" className={BTN_SECONDARY_CLASS}>
                View Memories
              </Link>
            </div>
          </section>
        </div>
      </main>
  );
};

export default About;
