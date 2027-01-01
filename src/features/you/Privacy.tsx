import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { CLINICAL_COPY } from '../../domain/catalog';
import { Card } from '../../ui/components/ui';

export function Privacy() {
  return (
    <div className="mx-auto max-w-[760px] space-y-6">
      <Link to="/you" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text">
        <ChevronLeft size={18} aria-hidden="true" />
        You
      </Link>

      <header>
        <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">Privacy</h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">Plain language. Short version: it all stays on your device.</p>
      </header>

      <Card className="space-y-4 text-[15px]">
        <section>
          <h2 className="text-[17px] font-semibold text-ink">What Somnia stores</h2>
          <p className="mt-1 text-ink-muted">
            Your onboarding answers, display name, companion name, sleep logs, day events, experiments and check-ins,
            pattern feedback, weekly report snapshots, and settings such as time format and temperature unit.
          </p>
        </section>
        <section>
          <h2 className="text-[17px] font-semibold text-ink">Where it is stored</h2>
          <p className="mt-1 text-ink-muted">
            In this browser's IndexedDB on this device. Somnia has no accounts, no server, and no cloud sync. Your data
            is not sent anywhere, and the app makes no network requests carrying your data.
          </p>
        </section>
        <section>
          <h2 className="text-[17px] font-semibold text-ink">What is never collected</h2>
          <p className="mt-1 text-ink-muted">
            No email or phone number, no contacts, no location, no health device data, no payment details, no
            advertising identifiers, no analytics, and no crash telemetry.
          </p>
        </section>
        <section>
          <h2 className="text-[17px] font-semibold text-ink">Who can see it</h2>
          <p className="mt-1 text-ink-muted">{CLINICAL_COPY.privacyAccessNote}</p>
        </section>
        <section>
          <h2 className="text-[17px] font-semibold text-ink">Backups and moving devices</h2>
          <p className="mt-1 text-ink-muted">
            You can export a JSON backup file and import it on another phone or laptop, or keep it somewhere safe. The
            file is not encrypted by Somnia, so store it carefully. Export CSV files for spreadsheets. Phone and laptop
            keep separate copies unless you move a backup file between them.
          </p>
        </section>
        <section>
          <h2 className="text-[17px] font-semibold text-ink">Deleting your data</h2>
          <p className="mt-1 text-ink-muted">
            You → Data → Delete all data wipes Somnia's local database, local storage keys, caches, and service worker
            registrations from this browser. There is no remote copy to delete. Because there is no server, we cannot
            recover your data after deletion.
          </p>
        </section>
        <section>
          <h2 className="text-[17px] font-semibold text-ink">Limits</h2>
          <p className="mt-1 text-ink-muted">
            Somnia is an educational sleep-rhythm tool. It is not a medical device and does not diagnose or treat any
            condition. Content was self-reviewed and not externally clinically reviewed.
          </p>
        </section>
      </Card>
    </div>
  );
}
