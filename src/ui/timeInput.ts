// Time text parsing for the planner and time wrappers.

import type { TimeFormat } from '../domain/types';
import { formatClock } from '../domain/time';

export type ParsedTime = { ok: true; clockMin: number } | { ok: false; error: string };

export const TIME_ERROR_GENERIC = 'Add a time like 3:00 pm.';
export const TIME_ERROR_AMPM = 'Add AM or PM so we know which 3 you mean.';

/** Parse an explicit clock time. Bare numbers without AM/PM are rejected in 12h mode. */
export function parseTimeText(raw: string, format: TimeFormat): ParsedTime {
  const text = raw.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\./g, '');
  if (!text) return { ok: false, error: format === '24h' ? 'Add a time like 15:00.' : TIME_ERROR_GENERIC };

  if (format === '24h') {
    const m = /^(\d{1,2}):(\d{2})$/.exec(text);
    if (!m) return { ok: false, error: 'Add a time like 15:00.' };
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h > 23 || min > 59) return { ok: false, error: 'Add a time like 15:00.' };
    return { ok: true, clockMin: h * 60 + min };
  }

  // 12h mode
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(text);
  if (!match) return { ok: false, error: TIME_ERROR_GENERIC };
  const h = Number(match[1]);
  const min = match[2] ? Number(match[2]) : 0;
  const period = match[3];
  if (!period) return { ok: false, error: TIME_ERROR_AMPM };
  if (h < 1 || h > 12 || min > 59) return { ok: false, error: TIME_ERROR_GENERIC };
  let hour24 = h % 12;
  if (period === 'pm') hour24 += 12;
  return { ok: true, clockMin: hour24 * 60 + min };
}

export function clockMinToInput(clockMin: number, format: TimeFormat): string {
  return formatClock(clockMin, format);
}
