import type {
  CrackProgress,
  CrackerPhase,
  EcdsaTarget as EcdsaTargetView,
} from '../lib/types';
import { formatCount, formatDuration, groupHex } from '../lib/format';
import { ArrowIcon, CheckIcon } from './Icons';
import { CopyButton } from './CopyButton';
import { LiveDuration } from './LiveDuration';

interface EcdsaTargetProps {
  target: EcdsaTargetView | null;
  phase: CrackerPhase;
  progress: CrackProgress;
  currentBits: number;
}

export function EcdsaTarget({
  target,
  phase,
  progress,
  currentBits,
}: EcdsaTargetProps) {
  if (!target) {
    const pendingLabel = phase === 'booting' ? 'Booting' : 'Generating';

    return (
      <article className="target-card target-card--pending" aria-busy="true">
        <header className="target-card__head">
          <div>
            <h2 className="target-card__title">ECDSA-{currentBits}</h2>
          </div>
          <span className="target-status target-status--pending">
            <span className="spinner" aria-hidden="true" />
            {pendingLabel}
          </span>
        </header>

        <div className="target-card__modulus-block">
          <div className="field-label">
            <span>Public key Q</span>
          </div>
          <div className="skeleton skeleton--modulus" />
        </div>

        <div className="target-meta">
          <div className="target-meta__item">
            <span className="target-meta__label">Scalar</span>
            <span className="target-meta__value">{currentBits} bits</span>
          </div>
          <div className="target-meta__item">
            <span className="target-meta__label">Curve</span>
            <span className="target-meta__value">P-384</span>
          </div>
          <div className="target-meta__item">
            <span className="target-meta__label">Field</span>
            <span className="target-meta__value">384 bits</span>
          </div>
        </div>

        <div className="target-card__pending-body">
          <p>Generating a fresh P-384 key…</p>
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
          ? `ECDSA-${target.bits} broken in ${formatDuration(broken.durationMs)}.`
          : `Cracking ECDSA-${target.bits}.`}
      </p>

      <header className="target-card__head">
        <div>
          <h2 className="target-card__title">ECDSA-{target.bits}</h2>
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
          <span>Public key Q</span>
          <CopyButton value={target.publicKey} label="public key" />
        </div>
        <div
          className={`target-card__modulus target-card__modulus--key ${isBroken ? 'is-broken' : ''}`}
        >
          {groupHex(target.publicKey)}
        </div>
      </div>

      <div className="target-meta">
        <div className="target-meta__item">
          <span className="target-meta__label">Scalar</span>
          <span className="target-meta__value">{target.bits} bits</span>
        </div>
        <div className="target-meta__item">
          <span className="target-meta__label">Curve</span>
          <span className="target-meta__value">P-384</span>
        </div>
        <div className="target-meta__item">
          <span className="target-meta__label">Field</span>
          <span className="target-meta__value">384 bits</span>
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
                <span className="break-headline__label">
                  Private key recovered
                </span>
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
              <span className="recovered__label">d</span>
              <code className="recovered__value">{broken.scalar}</code>
              <span className="recovered__note">
                recovered scalar · {broken.bits} bits
              </span>
            </div>
            <div className="recovered__item">
              <span className="recovered__label">Q = d × G</span>
              <code className="recovered__value recovered__value--hex">
                {groupHex(broken.publicKey)}
              </code>
              <span className="recovered__note">
                P-384 public key · verified
              </span>
            </div>
          </div>

          <div className="target-card__foot">
            <span className="verified-line">
              <CheckIcon />
              d × G = Q verified
            </span>
            <span className="next-target">
              Next: ECDSA-{target.bits + 1}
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
