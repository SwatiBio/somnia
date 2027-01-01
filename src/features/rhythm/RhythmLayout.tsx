import { NavLink, Outlet } from 'react-router-dom';
import { cx } from '../../ui/components/ui';
import { PageTour, RHYTHM_TOUR_STEPS } from '../../ui/components/PageTour';

const TABS = [
  { to: '/rhythm', label: 'Clock', end: true },
  { to: '/rhythm/progress', label: 'Progress', end: false },
  { to: '/rhythm/patterns', label: 'Patterns', end: false },
  { to: '/rhythm/reports', label: 'Reports', end: false },
];

export function RhythmLayout() {
  return (
    <div className="mx-auto max-w-[860px] space-y-6">
      <PageTour pageKey="rhythm" steps={RHYTHM_TOUR_STEPS} />
      <header>
        <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">Your rhythm</h1>
        <p className="mt-1.5 max-w-[62ch] text-[15px] text-ink-muted">
          Your clock is set by light, timing, and habit. Here's what a steady day looks like for you.
        </p>
      </header>

      <nav aria-label="Rhythm views" className="flex gap-1 overflow-x-auto rounded-lg bg-surface-2 p-1">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              cx(
                'flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-primary font-semibold text-on-primary'
                  : 'text-ink-muted hover:bg-surface hover:text-ink',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
