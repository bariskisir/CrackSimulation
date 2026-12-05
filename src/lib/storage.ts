import type { AlgorithmId, BrokenKey } from './types';

const PREFIX = 'crack-simulation:v1:';

function storageKey(algorithm: AlgorithmId): string {
  return `${PREFIX}${algorithm}`;
}

function isRecord(value: unknown, algorithm: AlgorithmId): value is BrokenKey {
  if (!value || typeof value !== 'object') return false;

  const record = value as Record<string, unknown>;

  if (record.algorithm !== algorithm) return false;
  if (typeof record.bits !== 'number' || record.bits < 2) return false;
  if (typeof record.durationMs !== 'number' || record.durationMs < 0) {
    return false;
  }
  if (typeof record.iterations !== 'number' || record.iterations < 0) {
    return false;
  }
  if (typeof record.method !== 'string') return false;
  if (typeof record.completedAt !== 'number') return false;

  if (algorithm === 'rsa') {
    return (
      typeof record.n === 'string' &&
      typeof record.e === 'string' &&
      typeof record.p === 'string' &&
      typeof record.q === 'string' &&
      typeof record.phi === 'string' &&
      typeof record.d === 'string'
    );
  }

  return (
    typeof record.publicKey === 'string' && typeof record.scalar === 'string'
  );
}

export function loadRecords(algorithm: AlgorithmId): BrokenKey[] {
  try {
    const raw = window.localStorage.getItem(storageKey(algorithm));
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const byBits = new Map<number, BrokenKey>();

    for (const entry of parsed) {
      if (!isRecord(entry, algorithm)) continue;
      const existing = byBits.get(entry.bits);
      if (!existing || existing.completedAt < entry.completedAt) {
        byBits.set(entry.bits, entry);
      }
    }

    return [...byBits.values()].sort(
      (left, right) => right.completedAt - left.completedAt,
    );
  } catch {
    return [];
  }
}

export function saveRecords(
  algorithm: AlgorithmId,
  records: BrokenKey[],
): void {
  try {
    const key = storageKey(algorithm);
    if (records.length === 0) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(records));
  } catch {
    // Storage can be unavailable or full; the live simulation still works.
  }
}

export function clearRecords(algorithm: AlgorithmId): void {
  try {
    window.localStorage.removeItem(storageKey(algorithm));
  } catch {
    // Ignore storage failures.
  }
}
