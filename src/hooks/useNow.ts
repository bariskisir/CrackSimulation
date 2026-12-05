import { useEffect, useState } from 'react';

export function useNow(intervalMs = 100, enabled = true): number {
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (!enabled) return;

    setNow(performance.now());
    const id = window.setInterval(() => setNow(performance.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs]);

  return now;
}
