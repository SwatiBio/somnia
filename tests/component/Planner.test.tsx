import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Planner } from '../../src/features/planner/Planner';
import { ToastProvider } from '../../src/ui/components/Toast';
import { SomniaProvider } from '../../src/hooks/useSomniaData';
import { appStore } from '../../src/data/db';
import { makeProfile } from '../helpers';

async function resetWithProfile(): Promise<void> {
  const now = new Date();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  // Keep times deterministic relative to "now": anchor 7:00, target defined from a 15m latency and 5 cycles.
  await appStore.clearAll();
  await appStore.saveProfile(
    makeProfile({
      timezone: tz,
      wakeAnchorMin: 420,
      targetBedtimeMin: 1395,
      sleepLatencyMin: 15,
      preferredCycles: 5,
      timeFormat: '12h',
      onboardingCompletedAt: now.toISOString(),
    }),
  );
}

function renderPlanner(initialEntry = '/planner') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <SomniaProvider>
          <Routes>
            <Route path="/planner" element={<Planner />} />
          </Routes>
        </SomniaProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Planner screen', () => {
  beforeEach(async () => {
    localStorage.setItem('somnia.tour.planner', '1');
    await resetWithProfile();
  });

  it('shows the 3 pm answer: 4:45 pm primary, 3:20 pm secondary, daytime main options in the disclosure', async () => {
    const user = userEvent.setup();
    renderPlanner();
    const input = await screen.findByLabelText('I want to sleep at');
    await user.clear(input);
    await user.type(input, '3:00 pm');

    expect(await screen.findByText('Recommended nap')).toBeInTheDocument();
    const primarySection = screen.getByText('Recommended nap').closest('div')!;
    expect(within(primarySection).getByText('4:45 pm')).toBeInTheDocument();
    // Full-cycle nap reason and REM hint
    expect(screen.getByText(/chance to reach REM in the final third/i)).toBeInTheDocument();
    // Other options stay hidden until the disclosure is opened (ADHD-friendly calm screen).
    const disclosure = screen.getByText('Show other options').closest('details')!;
    expect(disclosure).not.toHaveAttribute('open');
    await user.click(screen.getByText('Show other options'));
    expect(disclosure).toHaveAttribute('open');
    expect(screen.getByText('3:20 pm')).toBeInTheDocument();
    expect(screen.getByText(/Need a full night starting at 3:00 pm/i)).toBeInTheDocument();
    expect(screen.getByText('9:15 pm')).toBeInTheDocument();
    expect(screen.getByText('10:45 pm')).toBeInTheDocument();
    expect(screen.getByText('12:15 am')).toBeInTheDocument();
  });

  it('rejects a bare 3 with the AM/PM error', async () => {
    const user = userEvent.setup();
    renderPlanner();
    const input = await screen.findByLabelText('I want to sleep at');
    await user.clear(input);
    await user.type(input, '3');
    expect(await screen.findByText('Add AM or PM so we know which 3 you mean.')).toBeInTheDocument();
  });

  it('supports Main sleep override at 3 pm with the circadian caveat', async () => {
    const user = userEvent.setup();
    renderPlanner();
    const input = await screen.findByLabelText('I want to sleep at');
    await user.clear(input);
    await user.type(input, '3:00 pm');
    await user.click(screen.getByRole('button', { name: 'Main sleep' }));
    expect(await screen.findByText(/runs against your body clock/i)).toBeInTheDocument();
    expect(screen.getByText('Recommended wake time')).toBeInTheDocument();
  });

  it('wake-at mode recommends 11:15 pm for a 7:00 am wake', async () => {
    const user = userEvent.setup();
    renderPlanner();
    const input = await screen.findByLabelText('I want to sleep at');
    await user.click(screen.getByRole('button', { name: 'Wake at' }));
    const wakeInput = screen.getByLabelText('I need to wake at');
    await user.clear(wakeInput);
    await user.type(wakeInput, '7:00 am');
    expect(await screen.findByText('Recommended lights out')).toBeInTheDocument();
    expect(screen.getAllByText('11:15 pm').length).toBeGreaterThan(0);
    await user.click(screen.getByText('Show other options'));
    expect(screen.getAllByText('9:45 pm').length).toBeGreaterThan(0);
    expect(screen.getAllByText('12:45 am').length).toBeGreaterThan(0);
    expect(input).toBeInTheDocument();
  });

  it('restores mode and time from URL query', async () => {
    renderPlanner('/planner?mode=sleepAt&t=15:00&intent=auto');
    expect(await screen.findByDisplayValue('3:00 pm')).toBeInTheDocument();
    expect(await screen.findByText('4:45 pm')).toBeInTheDocument();
  });
});

