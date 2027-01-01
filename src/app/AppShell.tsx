import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Check, CircleDot, Clock3, House, ListChecks, UserRound } from 'lucide-react';
import { cx } from '../ui/components/ui';
import { CloudCompanion } from '../ui/companion/CloudCompanion';

const NAV = [
  { to: '/today', label: 'Today', icon: House },
  { to: '/plan', label: 'Plan', icon: ListChecks },
  { to: '/planner', label: 'Planner', icon: Clock3 },
  { to: '/rhythm', label: 'Rhythm', icon: CircleDot },
  { to: '/you', label: 'You', icon: UserRound },
];

export function AppShell() {
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const h1 = mainRef.current?.querySelector('h1');
    if (h1) {
      h1.setAttribute('tabindex', '-1');
      (h1 as HTMLElement).focus({ preventScroll: true });
    }
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <div className="px-2">
          <p className="font-display text-[22px] font-semibold leading-tight text-ink">Somnia</p>
          <p className="mt-1 text-sm text-ink-muted">Sleep in step with your body.</p>
        </div>

        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors duration-150',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--focus-ring)]',
                    isActive
                      ? 'bg-surface-2 font-semibold text-primary-text'
                      : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={22} strokeWidth={isActive ? 2.2 : 1.75} aria-hidden="true" />
                    {item.label}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto rounded-xl border border-line bg-bg p-3">
          <div className="flex items-center gap-2.5">
            <CloudCompanion state="calm" size={40} />
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-sm font-medium text-ink">
                <Check size={14} aria-hidden="true" className="text-primary-text" />
                Saved on this device
              </p>
              <p className="text-xs text-ink-muted">No account, nothing leaves your browser.</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-[248px]">
        <main
          ref={mainRef}
          id="main"
          className="mx-auto w-full max-w-[1080px] px-4 pb-28 pt-5 sm:px-5 md:px-8 lg:px-10 lg:pb-12 lg:pt-10"
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to !== '/rhythm'}
                className={({ isActive }) =>
                  cx(
                    'relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors duration-150',
                    isActive ? 'font-semibold text-primary-text' : 'text-ink-muted hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span aria-hidden="true" className="absolute top-0 h-0.5 w-8 rounded-full bg-primary-text" />
                    )}
                    <Icon size={24} strokeWidth={isActive ? 2.2 : 1.75} aria-hidden="true" />
                    {item.label}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
