import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Onboarding } from '../../src/features/onboarding/Onboarding';
import { ToastProvider } from '../../src/ui/components/Toast';
import { SomniaProvider } from '../../src/hooks/useSomniaData';
import { appStore } from '../../src/data/db';

function renderOnboarding() {
  return render(
    <MemoryRouter initialEntries={['/welcome']}>
      <ToastProvider>
        <SomniaProvider>
          <Routes>
            <Route path="/welcome" element={<Onboarding />} />
            <Route path="/today" element={<div>Today stub</div>} />
          </Routes>
        </SomniaProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Onboarding flow', () => {
  beforeEach(async () => {
    try {
      localStorage.removeItem('somnia.onboardingDraft');
    } catch {
      // ignore
    }
    await appStore.clearAll();
  });

  it('blocks under-18 users on the sleep step', async () => {
    const user = userEvent.setup();
    renderOnboarding();
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Under 18' }));
    expect(screen.getByText('Somnia is for adults 18 and over.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('completes all six steps and saves the profile locally', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    // Step 1: welcome
    expect(await screen.findByRole('heading', { name: 'Sleep in step with your body.' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 2: sleep now
    expect(await screen.findByLabelText('Usual bedtime')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 3: anchor
    expect(await screen.findByLabelText('Target wake time')).toBeInTheDocument();
    expect(screen.getByText(/11:15 pm to 11:45 pm/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 4: habits
    expect(await screen.findByText('Caffeine per day')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 5: health check
    expect(await screen.findByText('How sleepy are you during the day?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // Step 6: reveal + finish
    expect(await screen.findByRole('heading', { name: "Here's your starting plan" })).toBeInTheDocument();
    expect(screen.getByText('Anchor your wake time')).toBeInTheDocument();
    expect(screen.getByText('Your cloud checks in here daily.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start using Somnia' }));

    expect(await screen.findByText('Today stub')).toBeInTheDocument();
    const profile = await appStore.getProfile();
    expect(profile?.onboardingCompletedAt).not.toBeNull();
    expect(profile?.wakeAnchorMin).toBe(420);
    expect(profile?.targetBedtimeMin).toBe(1395);
    expect(profile?.preferredCycles).toBe(5);
    expect(profile?.companionName).toBeNull();
    expect(profile?.flags).toEqual([]);
  });

  it('shows clinician flag copy when a red flag is selected and keeps the flag on the profile', async () => {
    const user = userEvent.setup();
    renderOnboarding();
    await user.click(await screen.findByRole('button', { name: 'Continue' }));
    await user.click(screen.getByRole('button', { name: 'Continue' })); // step 2 defaults
    await user.click(screen.getByRole('button', { name: 'Continue' })); // step 3
    await user.click(screen.getByRole('button', { name: 'Continue' })); // step 4
    // Step 5: mark "Often" sleepy
    await user.click(await screen.findByRole('button', { name: 'Often' }));
    expect(screen.getByText('Worth a clinician visit')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Start using Somnia')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start using Somnia' }));
    expect(await screen.findByText('Today stub')).toBeInTheDocument();
    const profile = await appStore.getProfile();
    expect(profile?.flags).toContain('frequent_sleepiness');
    expect(profile?.flagsAcknowledgedAt).toBeNull();
  });
});
