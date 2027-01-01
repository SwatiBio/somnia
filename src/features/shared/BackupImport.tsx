import { useRef, useState } from 'react';
import {
  applyBackup,
  parseBackup,
  type BackupFile,
  type BackupSummary,
  type ImportResult,
} from '../../data/backup';
import { useSomnia } from '../../hooks/useSomniaData';
import { Button, Callout, Field, Sheet, cx } from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';

export function BackupImportDialog({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported?: (result: ImportResult) => void;
}) {
  const { store } = useSomnia();
  const { showToast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<BackupFile | null>(null);
  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setFile(null);
    setSummary(null);
    setMode('merge');
    setError(null);
    setBusy(false);
  }

  function close() {
    reset();
    onClose();
  }

  async function handleFile(selected: File | undefined) {
    setError(null);
    if (!selected) return;
    try {
      const text = await selected.text();
      const parsed = parseBackup(text);
      if (!parsed.ok) {
        setFile(null);
        setSummary(null);
        setError(parsed.message);
        return;
      }
      setFile(parsed.file);
      setSummary(parsed.summary);
    } catch {
      setFile(null);
      setSummary(null);
      setError("That file isn't a Somnia backup, or it's from a newer version.");
    }
  }

  async function confirmImport() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const result = await applyBackup(store, file, mode);
      showToast({ message: `Import complete. ${result.added} records added, ${result.updated} updated.` });
      onImported?.(result);
      close();
    } catch {
      setBusy(false);
      setError("Couldn't apply that backup. Nothing was changed. Try again.");
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Import backup"
      footer={
        file ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="ghost" onClick={reset}>
              Choose another file
            </Button>
            <Button full loading={busy} onClick={confirmImport}>
              {mode === 'replace' ? 'Replace everything' : 'Merge with this device'}
            </Button>
          </div>
        ) : (
          <Button variant="secondary" full onClick={close}>
            Cancel
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <Field
          label="Backup file"
          htmlFor="backup-file"
          helper="Choose a Somnia backup (.json) exported from this or another device."
        >
          <input
            ref={fileInput}
            id="backup-file"
            type="file"
            accept="application/json,.json"
            className="block w-full text-sm text-ink-muted file:mr-3 file:min-h-11 file:rounded-xl file:border file:border-line file:bg-surface-2 file:px-4 file:text-sm file:font-semibold file:text-ink"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </Field>

        {error && (
          <Callout tone="danger" icon={<span aria-hidden="true">!</span>}>
            <p className="text-sm">{error}</p>
          </Callout>
        )}

        {file && summary && (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface-2 p-3.5 text-sm">
              <p className="font-semibold text-ink">Backup from {file.exportedAt.slice(0, 10)}</p>
              <p className="mt-1 text-ink-muted">
                {summary.total} records: {summary.sleepLogs} sleep logs, {summary.dayEvents} events,{' '}
                {summary.experiments} experiments, {summary.checkins} check-ins, {summary.reports} reports.
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">How should it be applied?</legend>
              {(
                [
                  {
                    value: 'merge' as const,
                    title: 'Merge with this device',
                    desc: 'Keeps existing data. Newer edits win for matching records. Nothing is removed.',
                  },
                  {
                    value: 'replace' as const,
                    title: 'Replace everything',
                    desc: 'Wipes the data on this device first, then loads the backup.',
                  },
                ]
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={cx(
                    'flex min-h-11 cursor-pointer gap-3 rounded-xl border p-3.5 transition-colors duration-150',
                    mode === opt.value ? 'border-primary-text bg-surface-2' : 'border-line bg-surface hover:bg-surface-2',
                  )}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    value={opt.value}
                    checked={mode === opt.value}
                    onChange={() => setMode(opt.value)}
                    className="mt-1 size-4 accent-[color:var(--primary)]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{opt.title}</span>
                    <span className="mt-0.5 block text-sm text-ink-muted">{opt.desc}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            {mode === 'replace' && (
              <Callout tone="warning" title="Replace wipes this device's data first.">
                Export a backup from this device before replacing if you might want the current data back.
              </Callout>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
