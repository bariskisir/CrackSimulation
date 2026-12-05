import type { AlgorithmId, BrokenKey } from '../lib/types';
import { keyLabel } from '../lib/algorithms';
import {
  formatCount,
  formatDuration,
  groupDigits,
  groupHex,
} from '../lib/format';
import { CheckIcon } from './Icons';

interface BreakLogProps {
  algorithm: AlgorithmId;
  records: BrokenKey[];
}

function timeTone(milliseconds: number): string {
  if (milliseconds < 10) return 'is-fast';
  if (milliseconds < 1_000) return 'is-mid';
  if (milliseconds < 60_000) return 'is-slow';
  return 'is-severe';
}

function methodTone(method: string): string {
  if (method === 'Trial division' || method === 'Perfect square') {
    return 'is-trial';
  }
  if (method.includes('kangaroo')) return 'is-kangaroo';
  if (method.includes('Baby-step')) return 'is-bsgs';
  return 'is-rho';
}

export function BreakLog({ algorithm, records }: BreakLogProps) {
  const latest = records[0];
  const isRsa = algorithm === 'rsa';
  const isEcdsa = algorithm === 'ecdsa';
  const publicKeyLabel = isRsa
    ? 'Modulus n'
    : isEcdsa
      ? 'Public key Q'
      : 'Public key A';
  const secretLabel = isRsa
    ? 'Factors'
    : isEcdsa
      ? 'Private key d'
      : 'Recovered scalar k';

  return (
    <section className="break-log" aria-labelledby="log-title">
      <header className="break-log__head">
        <div>
          <h2 className="break-log__title" id="log-title">
            Break log
          </h2>
        </div>
        <span className="break-log__count">
          {records.length}
          <span>broken</span>
        </span>
      </header>

      <p className="sr-only" aria-live="polite">
        {latest
          ? `${keyLabel(algorithm, latest.bits)} broken in ${formatDuration(
              latest.durationMs,
            )}. ${records.length} keys broken total.`
          : 'No keys broken yet.'}
      </p>

      <div className="break-log__scroll">
        <table className="break-table">
          <thead>
            <tr>
              <th scope="col">Key</th>
              <th scope="col">{publicKeyLabel}</th>
              <th scope="col">{secretLabel}</th>
              <th scope="col">Crack time</th>
              <th scope="col">Method</th>
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td className="break-table__empty" colSpan={5}>
                  The ledger is empty. The first key is already being generated.
                </td>
              </tr>
            ) : (
              records.map((record, index) => (
                <tr
                  key={`${record.algorithm}-${record.bits}-${record.completedAt}`}
                  className={index === 0 ? 'break-table__row--latest' : undefined}
                >
                  <td data-label="Key">
                    <div className="key-cell">
                      <span className="key-cell__badge">
                        <CheckIcon />
                        {keyLabel(algorithm, record.bits)}
                      </span>
                      <span className="key-cell__meta">
                        {record.algorithm === 'rsa'
                          ? `${record.digits} digits`
                          : record.algorithm === 'ecdsa'
                            ? `P-384 · ${record.bits}-bit scalar`
                            : `${record.bits}-bit scalar`}
                      </span>
                    </div>
                  </td>

                  {record.algorithm === 'rsa' ? (
                    <>
                      <td data-label="Modulus n">
                        <code className="number-cell">
                          {groupDigits(record.n)}
                        </code>
                      </td>

                      <td data-label="Factors">
                        <div className="factors-cell">
                          <code className="number-cell">
                            {groupDigits(record.p)}
                          </code>
                          <span className="factors-cell__times">×</span>
                          <code className="number-cell">
                            {groupDigits(record.q)}
                          </code>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td data-label={publicKeyLabel}>
                        <code className="number-cell number-cell--hex">
                          {groupHex(record.publicKey)}
                        </code>
                      </td>

                      <td data-label={secretLabel}>
                        <div className="factors-cell">
                          <code className="number-cell">{record.scalar}</code>
                        </div>
                      </td>
                    </>
                  )}

                  <td data-label="Crack time">
                    <div className="time-cell">
                      <strong
                        className={`time-cell__value ${timeTone(record.durationMs)}`}
                      >
                        {formatDuration(record.durationMs)}
                      </strong>
                      <span className="time-cell__meta">
                        {formatCount(record.iterations)} steps
                      </span>
                    </div>
                  </td>

                  <td data-label="Method">
                    <span className={`method-tag ${methodTone(record.method)}`}>
                      {record.method}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
