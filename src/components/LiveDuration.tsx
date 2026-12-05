import { useNow } from '../hooks/useNow';
import { formatDuration } from '../lib/format';

interface LiveDurationProps {
  startedAt: number;
  frozenMs?: number;
  className?: string;
}

export function LiveDuration({ startedAt, frozenMs, className }: LiveDurationProps) {
  const now = useNow(100, frozenMs === undefined);
  const elapsed = frozenMs ?? Math.max(0, now - startedAt);

  return <span className={className}>{formatDuration(elapsed)}</span>;
}
