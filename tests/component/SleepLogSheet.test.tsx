import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SleepLogSheet } from '../../src/features/shared/SleepLogSheet';
import { ToastProvider } from '../../src/ui/components/Toast';
import { appStore } from '../../src/data/db';

function renderSheet(onClose: () => void = () => undefined) {
  return render(
    <ToastProvider>
      <SleepLogSheet open onClose={onClose} timezone="UTC" timeFormat="12h" referenceDate="2026-06-15" />
    </ToastProvider>,
  );
}

describe('SleepLogSheet', () => {
  beforeEach(async () => {
    await appStore.clearAll();
  });

  it('saves a night log and resolves the previous-day start across midnight', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderSheet(onClose);

    expect(await screen.findByText('Add a sleep or nap')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quality 4: Good' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const logs = await appStore.listSleepLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0].kind).toBe('night');
    expect(logs[0].sleepStart).toBe('2026-06-14T23:00:00.000Z');
    expect(logs[0].wakeTime).toBe('2026-06-15T07:00:00.000Z');
    expect(logs[0].localDate).toBe('2026-06-15');
    expect(logs[0].quality).toBe(4);
    expect(onClose).toHaveBeenCalled();
  });

  it('asks for confirmation on a sleep over 16 hours, then saves on Save anyway', async () => {
    const user = userEvent.setup();
    renderSheet();
    await screen.findByText('Add a sleep or nap');

    const start = screen.getByLabelText('Fell asleep');
    const wake = screen.getByLabelText('Woke up');
    await user.clear(start);
    await user.type(start, '00:00');
    await user.clear(wake);
    await user.type(wake, '23:00');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Is that right?')).toBeInTheDocument();
    expect(await appStore.listSleepLogs()).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Save anyway' }));
    const logs = await appStore.listSleepLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0].sleepStart).toBe('2026-06-15T00:00:00.000Z');
    expect(logs[0].wakeTime).toBe('2026-06-15T23:00:00.000Z');
  });
});
