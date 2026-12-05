const GROUPED_INTEGER = /\B(?=(\d{3})+(?!\d))/g;

export function groupDigits(value: string): string {
  return value.replace(GROUPED_INTEGER, ' ');
}

export function groupHex(value: string): string {
  return value.replace(/(.{8})/g, '$1 ').trim();
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value < 1_000) return String(Math.round(value));

  const units = ['K', 'M', 'B', 'T', 'Q'];
  let scaled = value;
  let unitIndex = -1;

  while (scaled >= 1_000 && unitIndex < units.length - 1) {
    scaled /= 1_000;
    unitIndex += 1;
  }

  const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  return `${scaled.toFixed(digits)}${units[unitIndex]}`;
}

export function formatDuration(milliseconds: number): string {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return '—';

  // Browsers clamp performance.now() to ~0.1 ms, so anything below that is
  // better reported as a bound than as fake nanosecond precision.
  if (milliseconds < 0.1) return '<0.1 ms';

  if (milliseconds < 1_000) {
    const digits = milliseconds < 10 ? 2 : milliseconds < 100 ? 1 : 0;
    return `${milliseconds.toFixed(digits)} ms`;
  }

  const totalSeconds = milliseconds / 1_000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(totalSeconds < 10 ? 2 : 1)} s`;
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);

  if (totalMinutes < 60) {
    return `${totalMinutes}m ${seconds.toString().padStart(2, '0')}s`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
}


