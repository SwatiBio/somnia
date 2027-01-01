// CSV exports and the delete-all-data routine.

import type { DayEvent, SleepLog } from '../domain/types';
import { inBedMinutes, asleepMinutes } from '../domain/regularity';
import { localParts } from '../domain/time';
import { db } from './db';

function csvCell(value: string | number | null | undefined): string {
  if (value == null) return '';
  const s = String(value);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function localStamp(iso: string, tz: string): string {
  const p = localParts(new Date(iso), tz);
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${p.date} ${pad(p.hour)}:${pad(p.minute)}`;
}

export function buildSleepLogsCsv(logs: SleepLog[], sleepLatencyMin: number): string {
  const header = [
    'id',
    'kind',
    'sleep_start_iso',
    'wake_time_iso',
    'sleep_start_local',
    'wake_time_local',
    'timezone',
    'local_date',
    'duration_min',
    'asleep_est_min',
    'quality',
    'awakenings',
    'note',
  ];
  const rows = logs
    .filter((l) => !l.deletedAt)
    .slice()
    .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart))
    .map((l) => [
      l.id,
      l.kind,
      l.sleepStart,
      l.wakeTime,
      localStamp(l.sleepStart, l.timezone),
      localStamp(l.wakeTime, l.timezone),
      l.timezone,
      l.localDate,
      inBedMinutes(l),
      asleepMinutes(l, sleepLatencyMin),
      l.quality,
      l.awakenings,
      l.note,
    ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function buildEventsCsv(events: DayEvent[]): string {
  const header = [
    'id',
    'type',
    'occurred_at_iso',
    'occurred_at_local',
    'timezone',
    'local_date',
    'amount',
    'note',
  ];
  const rows = events
    .filter((e) => !e.deletedAt)
    .slice()
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .map((e) => [
      e.id,
      e.type,
      e.occurredAt,
      localStamp(e.occurredAt, e.timezone),
      e.timezone,
      e.localDate,
      e.amount,
      e.note,
    ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function downloadText(filename: string, content: string, mime: string, withBom = false): void {
  const blob = new Blob([withBom ? '\uFEFF' : '', content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Wipe all local Somnia data: IndexedDB, localStorage keys, caches, service worker registrations. */
export async function deleteAllLocalData(): Promise<void> {
  try {
    await db.delete();
  } catch {
    // ignore database delete errors; fall through to the other wipes
  }
  try {
    if (typeof indexedDB !== 'undefined' && typeof indexedDB.deleteDatabase === 'function') {
      indexedDB.deleteDatabase('somnia');
    }
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('somnia')) keys.push(key);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    // ignore
  }
  try {
    if (typeof caches !== 'undefined') {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  } catch {
    // ignore
  }
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister()));
    }
  } catch {
    // ignore
  }
  await db.open().catch(() => undefined);
}

export function welcomeUrl(): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}welcome`;
}
