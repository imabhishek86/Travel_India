import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import { PrimaryButton } from '../components/ui/Buttons';
import { useAuth } from '../hooks/useAuth';
import { useMemoriesWithPhotos } from '../hooks/useMemoriesWithPhotos';
import { DEFAULT_DEMO_LOCATIONS } from '../data/locations';
import { isSubscriptionActive } from '../utils/subscription';
import LegacyMigrationModal from '../components/LegacyMigrationModal';
import StatusBanner from '../components/ui/StatusBanner';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  BADGE_SUCCESS_CLASS,
  BTN_SECONDARY_CLASS,
  CARD_CLASS,
  CONTAINER_NARROW_CLASS,
} from '../styles/designTokens';

const formatAccountDate = (isoDate) => {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const getPlacesCount = () => {
  try {
    const saved = localStorage.getItem('travelMapLocations');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.length;
    }
  } catch {
    // fallback
  }
  return DEFAULT_DEMO_LOCATIONS.length;
};

const Profile = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { memories, cloudMemories, localMemories, photoUrls, refreshMemories } =
    useMemoriesWithPhotos();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMigrationModalOpen, setIsMigrationModalOpen] = useState(false);
  const [migrationBanner, setMigrationBanner] = useState('');

  const unmigratedLocalCount = useMemo(() => {
    const migratedIds = new Set(
      cloudMemories.map((m) => m.legacyLocalId).filter(Boolean)
    );
    return localMemories.filter((m) => !migratedIds.has(m.id)).length;
  }, [cloudMemories, localMemories]);

  const isPlusActive = isSubscriptionActive();
  const placesCount = useMemo(() => getPlacesCount(), []);
  const photosCount = useMemo(() => {
    const ids = new Set();
    memories.forEach((m) => {
      if (!Array.isArray(m.photoIds)) return;
      m.photoIds.forEach((pid) => {
        if (photoUrls[pid]) ids.add(pid);
      });
    });
    return ids.size;
  }, [memories, photoUrls]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  const initial =
    user?.name && typeof user.name === 'string'
      ? user.name.trim().charAt(0).toUpperCase()
      : 'T';

  return (
    <main className={`${CONTAINER_NARROW_CLASS} space-y-6`}>
      <PageHeader
        eyebrow="Traveler Account"
        title="Traveler Profile"
        description="Manage your active TravelMap India account session and review your journal footprint."
        rightLinks={[
          { to: '/my-travels', label: 'My Travels' },
          { to: '/memories', label: 'Memories Gallery' },
          { to: '/premium', label: 'TravelMap Plus' },
        ]}
      />

      {/* Profile Identity Card */}
      <section
        aria-label="Authenticated User Details"
        className={`${CARD_CLASS} p-6 sm:p-8 space-y-6`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F3EFE6]">
          <div className="flex items-center gap-4 min-w-0">
            {user?.profileImage ? (
              <img
                src={user.profileImage}
                alt={user.name || 'User avatar'}
                className="w-16 h-16 rounded-full object-cover border-2 border-[#E9E3D9] shrink-0"
              />
            ) : (
              <div
                className="w-16 h-16 rounded-full bg-gradient-to-br from-[#FFF5F0] to-[#FFE7DC] border border-orange-200/90 text-[#C92D00] flex items-center justify-center text-2xl font-bold font-serif shrink-0 shadow-2xs"
                aria-hidden="true"
              >
                {initial}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#292521] truncate">
                  {user?.name || 'Traveler'}
                </h2>
                {isPlusActive ? (
                  <span className={BADGE_SUCCESS_CLASS}>TravelMap Plus</span>
                ) : (
                  <span className={BADGE_NEUTRAL_CLASS}>Free Plan</span>
                )}
              </div>
              <p className="text-sm text-stone-500 truncate">{user?.email || '—'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={`${BTN_SECONDARY_CLASS} self-start sm:self-center shrink-0`}
          >
            {isLoggingOut ? 'Logging out...' : 'Logout'}
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500">
              Full Name
            </dt>
            <dd className="text-[#292521] font-semibold mt-1">
              {user?.name || '—'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500">
              Email Address
            </dt>
            <dd className="text-[#292521] font-medium mt-1 break-all">
              {user?.email || '—'}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500">
              Account Created
            </dt>
            <dd className="text-[#292521] font-medium mt-1">
              {formatAccountDate(user?.createdAt)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500">
              Membership
            </dt>
            <dd className="mt-1">
              <Link
                to="/premium"
                className="text-sm font-semibold text-[#D93608] hover:text-[#B52800] transition-colors"
              >
                {isPlusActive ? 'TravelMap Plus Active →' : 'Upgrade to Plus →'}
              </Link>
            </dd>
          </div>
        </dl>
      </section>

      {/* Personal Journal Summary */}
      <section aria-label="Journal Footprint" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Places Visited"
          value={placesCount}
          sublabel="Pinned across India"
        />
        <StatCard
          label="Memories Added"
          value={memories.length}
          sublabel="Journal entries"
          accent
        />
        <StatCard
          label="Photos Saved"
          value={photosCount}
          sublabel="In browser gallery"
        />
      </section>

      {/* Legacy Local-to-Cloud Backup & Migration */}
      <section className={`${CARD_CLASS} p-6 sm:p-7 space-y-4`}>
        <StatusBanner
          message={migrationBanner}
          onDismiss={() => setMigrationBanner('')}
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className={BADGE_ACCENT_CLASS}>Cloud Backup &amp; Migration</span>
            <h2 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight pt-1">
              Legacy Browser Memories
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              {localMemories.length === 0
                ? 'No legacy browser memories detected in localStorage.'
                : unmigratedLocalCount > 0
                  ? `${unmigratedLocalCount} local ${unmigratedLocalCount === 1 ? 'memory' : 'memories'} found in this browser. Preview and copy them safely to MongoDB and Cloudinary.`
                  : 'All local browser memories are already backed up in MongoDB.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsMigrationModalOpen(true)}
            className={`${BTN_SECONDARY_CLASS} shrink-0`}
          >
            Preview &amp; Migrate
          </button>
        </div>
      </section>

      {/* Quick Journal Shortcuts */}
      <section className={`${CARD_CLASS} p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <span className={BADGE_ACCENT_CLASS}>Your Journal</span>
          <h2 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight pt-1">
            Continue documenting your travels
          </h2>
          <p className="text-xs sm:text-sm text-stone-600">
            Jump back to the interactive map or browse your timeline and memories gallery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <PrimaryButton to="/">Open India Map</PrimaryButton>
          <Link to="/memories" className={BTN_SECONDARY_CLASS}>
            Memories Gallery
          </Link>
        </div>
      </section>

      {isMigrationModalOpen && (
        <LegacyMigrationModal
          onClose={() => setIsMigrationModalOpen(false)}
          onMigrationComplete={(result) => {
            refreshMemories();
            if (result && result.migratedCount > 0) {
              setMigrationBanner(
                `Safely migrated ${result.migratedCount} ${result.migratedCount === 1 ? 'memory' : 'memories'} to MongoDB. Local copies remain preserved.`
              );
            }
          }}
        />
      )}
    </main>
  );
};

export default Profile;
