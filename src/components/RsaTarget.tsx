import type {
  CrackProgress,
  CrackerPhase,
  RsaTarget as RsaTargetView,
} from '../lib/types';
import { formatCount, formatDuration, groupDigits } from '../lib/format';
import { ArrowIcon, CheckIcon } from './Icons';
import { CopyButton } from './CopyButton';
import { LiveDuration } from './LiveDuration';

interface RsaTargetProps {
  target: RsaTargetView | null;
  phase: CrackerPhase;
  progress: CrackProgress;
  currentBits: number;
}

export function RsaTarget({
  target,
  phase,
  progress,
  currentBits,
}: RsaTargetProps) {
  if (!target) {
    const pendingLabel = phase === 'booting' ? 'Booting' : 'Generating';

    return (
      <article className="target-card target-card--pending" aria-busy="true">
        <header className="target-card__head">
          <div>
            <h2 className="target-card__title">RSA-{currentBits}</h2>
          </div>
          <span className="target-status target-status--pending">
            <span className="spinner" aria-hidden="true" />
            {pendingLabel}
          </span>
        </header>

        <div className="target-card__modulus-block">
          <div className="field-label">
            <span>Modulus n</span>
          </div>
          <div className="skeleton skeleton--modulus" />
        </div>

        <div className="target-meta">
          <div className="target-meta__item">
            <span className="target-meta__label">Bits</span>
            <span className="target-meta__value">{currentBits}</span>
          </div>
          <div className="target-meta__item">
            <span className="target-meta__label">Exponent</span>
            <span className="target-meta__value">—</span>
          </div>
          <div className="target-meta__item">
            <span className="target-meta__label">Method</span>
            <span className="target-meta__value">Preparing</span>
          </div>
        </div>

        <div className="target-card__pending-body">
          <p>Generating a fresh modulus…</p>
        </div>
      </article>
    );
  }

  const broken = target.status === 'broken' ? target.broken : undefined;
  const isBroken = Boolean(broken);
  const method = broken?.method ?? progress.method;
  const iterations = broken?.iterations ?? progress.iterations;

  return (
    <article
      className={`target-card ${isBroken ? 'target-card--broken' : 'target-card--active'}`}
      aria-busy={!isBroken}
    >
      <p className="sr-only" aria-live="polite">
        {isBroken && broken
          ? `RSA-${target.bits} broken in ${formatDuration(broken.durationMs)}.`
          : `Cracking RSA-${target.bits}.`}
      </p>

      <header className="target-card__head">
        <div>
          <h2 className="target-card__title">RSA-{target.bits}</h2>
        </div>

        {isBroken ? (
          <span className="target-status target-status--broken">
            <CheckIcon />
            Broken
          </span>
        ) : (
          <span className="target-status target-status--active">
            <span className="target-status__ping" aria-hidden="true" />
            Cracking
          </span>
        )}
      </header>

      <div className="target-card__modulus-block">
        <div className="field-label">
          <span>Modulus n</span>
          <CopyButton value={target.n} label="modulus" />
        </div>
        <div className={`target-card__modulus ${isBroken ? 'is-broken' : ''}`}>
          {groupDigits(target.n)}
        </div>
      </div>

      <div className="target-meta">
        <div className="target-meta__item">
          <span className="target-meta__label">Bits</span>
          <span className="target-meta__value">{target.bits}</span>
        </div>
        <div className="target-meta__item">
          <span className="target-meta__label">Digits</span>
          <span className="target-meta__value">{target.n.length}</span>
        </div>
        <div className="target-meta__item">
          <span className="target-meta__label">Exponent</span>
          <span className="target-meta__value">{target.e}</span>
        </div>
      </div>

      {isBroken && broken ? (
        <div className="target-card__broken-body">
          <div className="break-headline">
            <div className="break-headline__stamp">
              <span className="break-headline__icon">
                <CheckIcon />
              </span>
              <div>
                <span className="break-headline__label">Factorization complete</span>
                <strong className="break-headline__time">
                  {formatDuration(broken.durationMs)}
                </strong>
              </div>
            </div>
            <div className="break-headline__stats">
              <span>
                <strong>{formatCount(broken.iterations)}</strong> steps
              </span>
              <span>{broken.method}</span>
            </div>
          </div>

          <div className="recovered">
            <div className="recovered__item">
              <span className="recovered__label">p</span>
              <code className="recovered__value">{groupDigits(broken.p)}</code>
              <span className="recovered__note">{broken.pBits} bits</span>
            </div>
            <div className="recovered__item">
              <span className="recovered__label">q</span>
              <code className="recovered__value">{groupDigits(broken.q)}</code>
              <span className="recovered__note">{broken.qBits} bits</span>
            </div>
            <div className="recovered__item">
              <span className="recovered__label">φ(n)</span>
              <code className="recovered__value">{groupDigits(broken.phi)}</code>
              <span className="recovered__note">totient</span>
            </div>
            <div className="recovered__item">
              <span className="recovered__label">d</span>
              <code className="recovered__value">{groupDigits(broken.d)}</code>
              <span className="recovered__note">private exponent</span>
            </div>
          </div>

          <div className="target-card__foot">
            <span className="verified-line">
              <CheckIcon />
              n = p × q verified
            </span>
            <span className="next-target">
              Next: RSA-{target.bits + 1}
              <ArrowIcon />
            </span>
          </div>
        </div>
      ) : (
        <div className="target-card__active-body">
          <div className="crack-metrics">
            <div className="crack-metric">
              <span className="crack-metric__label">Elapsed</span>
              <strong className="crack-metric__value crack-metric__value--live">
                <LiveDuration startedAt={target.startedAt} />
              </strong>
            </div>
            <div className="crack-metric">
              <span className="crack-metric__label">Iterations</span>
              <strong className="crack-metric__value">
                {formatCount(iterations)}
              </strong>
            </div>
            <div className="crack-metric">
              <span className="crack-metric__label">Method</span>
              <strong className="crack-metric__value crack-metric__value--method">
                {method}
              </strong>
            </div>
          </div>

        </div>
      )}
    </article>
  );
}
