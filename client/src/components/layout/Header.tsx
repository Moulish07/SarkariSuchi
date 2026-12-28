import { LogOut, Menu, Search, User, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { formatTodayHeaderIST } from '@/lib/format';
import { BrandLogo } from './BrandLogo';

const PRIMARY_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/jobs', label: 'Latest Jobs' },
  { to: '/admit-cards', label: 'Admit Cards' },
  { to: '/results', label: 'Results' },
  { to: '/answer-keys', label: 'Answer Keys' },
  { to: '/exam-calendar', label: 'Exam Calendar' },
  { to: '/categories', label: 'Categories' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  function handleQuickSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(trimmed ? `/jobs?q=${encodeURIComponent(trimmed)}` : '/jobs');
  }

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    navigate('/');
  }

  const firstName = user?.fullName?.split(' ')[0] ?? 'Account';

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      {/* Subtle utility edition bar */}
      <div className="bg-navy text-white">
        <div className="mx-auto flex max-w-editorial items-center justify-between px-4 py-1.5 text-[11px] sm:px-6">
          <p className="truncate font-medium tracking-wide text-white/90">
            Independent recruitment index · Always verify with official notifications
          </p>
          <p className="hidden shrink-0 tabular-nums text-white/75 sm:block">
            {formatTodayHeaderIST()} (IST)
          </p>
        </div>
        <div className="h-[2px] w-full bg-saffron" />
      </div>

      {/* Main navigation bar */}
      <div className="mx-auto flex h-16 max-w-editorial items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-4">
        <BrandLogo />

        <nav className="hidden min-w-0 items-center gap-0.5 lg:flex xl:gap-1" aria-label="Main navigation">
          {PRIMARY_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-sm px-2 py-2 text-[12px] font-medium transition-colors xl:px-2.5 xl:text-[13px] ${
                  isActive
                    ? 'bg-navy-tint text-navy underline decoration-saffron decoration-2 underline-offset-8'
                    : 'text-ink-subtle hover:bg-canvas hover:text-navy'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-line text-ink-subtle transition-colors hover:border-navy hover:text-navy"
            aria-label={searchOpen ? 'Close search bar' : 'Search notifications'}
            aria-expanded={searchOpen}
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            {user ? (
              <>
                <Link
                  to={user.principalType === 'admin' ? '/admin' : '/dashboard'}
                  className="inline-flex items-center gap-1.5 rounded border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-navy transition-colors hover:border-navy"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  {user.principalType === 'admin' ? 'Admin' : firstName}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1 rounded border border-line px-2.5 py-1.5 text-[13px] font-medium text-ink-subtle transition-colors hover:border-navy hover:text-navy"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap rounded border border-line px-2.5 py-1.5 text-[12.5px] font-medium text-navy transition-colors hover:border-navy hover:bg-navy-tint xl:px-3 xl:text-[13px]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="whitespace-nowrap rounded bg-navy px-2.5 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:bg-navy-dark xl:px-3 xl:text-[13px]"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-line text-navy lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Expandable quick search bar */}
      {searchOpen ? (
        <div className="border-t border-line bg-canvas">
          <form
            onSubmit={handleQuickSearch}
            className="mx-auto flex max-w-editorial items-center gap-2 px-4 py-3 sm:px-6"
          >
            <Search className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
            <input
              id="header-quick-search"
              name="q"
              type="search"
              autoFocus
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search jobs, org (UPSC, SSC, RRB), or state..."
              className="w-full rounded border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary focus:border-navy focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded bg-navy px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-dark"
            >
              Search
            </button>
          </form>
        </div>
      ) : null}

      {/* Mobile navigation drawer */}
      {mobileOpen ? (
        <div className="border-t border-line bg-surface lg:hidden">
          <nav className="mx-auto max-w-editorial space-y-1 px-4 py-3" aria-label="Mobile navigation">
            {PRIMARY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded border-l-2 px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'border-saffron bg-navy-tint text-navy'
                      : 'border-transparent text-ink-subtle hover:bg-canvas hover:text-navy'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            <div className="grid grid-cols-2 gap-2 border-t border-line pt-3">
              {user ? (
                <>
                  <Link
                    to={user.principalType === 'admin' ? '/admin' : '/dashboard'}
                    onClick={() => setMobileOpen(false)}
                    className="rounded border border-navy bg-navy-tint px-3 py-2 text-center text-sm font-medium text-navy"
                  >
                    {user.principalType === 'admin' ? 'Admin Panel' : 'My Dashboard'}
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="rounded border border-line px-3 py-2 text-center text-sm font-medium text-ink-subtle"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded border border-line px-3 py-2 text-center text-sm font-medium text-navy"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded bg-navy px-3 py-2 text-center text-sm font-medium text-white"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
