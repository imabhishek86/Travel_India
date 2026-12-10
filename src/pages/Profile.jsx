import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import { useAuth } from '../hooks/useAuth';
import {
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

const Profile = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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
          eyebrow="Account"
          title="Traveler Profile"
          description="Manage your active TravelMap India account session."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-map', label: 'Memory Map' },
          ]}
        />

        <section
          aria-label="Authenticated User Details"
          className={`${CARD_CLASS} p-6 sm:p-8 space-y-6`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-100">
            <div className="flex items-center gap-4 min-w-0">
              {user?.profileImage ? (
                <img
                  src={user.profileImage}
                  alt={user.name || 'User avatar'}
                  className="w-14 h-14 rounded-full object-cover border border-stone-200 shrink-0"
                />
              ) : (
                <div
                  className="w-14 h-14 rounded-full bg-orange-100 border border-orange-200 text-orange-800 flex items-center justify-center text-xl font-bold font-serif shrink-0"
                  aria-hidden="true"
                >
                  {initial}
                </div>
              )}

              <div className="min-w-0">
                <h2 className="text-xl font-bold font-serif text-stone-800 truncate">
                  {user?.name || 'Traveler'}
                </h2>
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

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Full Name
              </dt>
              <dd className="text-stone-800 font-medium mt-1">
                {user?.name || '—'}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Email Address
              </dt>
              <dd className="text-stone-800 font-medium mt-1 break-all">
                {user?.email || '—'}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Account Created
              </dt>
              <dd className="text-stone-800 font-medium mt-1">
                {formatAccountDate(user?.createdAt)}
              </dd>
            </div>
          </dl>
        </section>
      </main>
  );
};

export default Profile;
