// Browser-facing backup helpers shared by Today, You, and Welcome.

import { createBackupFile, serializeBackup } from '../../data/backup';
import { downloadText } from '../../data/exportIos';
import type { SomniaStore } from '../../data/store';

/** Build and download the JSON backup. Returns false when there is no profile yet. */
export async function exportBackupToFile(store: SomniaStore, now: Date): Promise<boolean> {
  const profile = await store.getProfile();
  if (!profile) return false;
  const file = await createBackupFile(store, now);
  const date = now.toISOString().slice(0, 10);
  downloadText(`somnia-backup-${date}.json`, serializeBackup(file), 'application/json');
  return true;
}
