import { useMemo } from 'react';
import type { AlgorithmId, BrokenKey } from '../lib/types';
import { keyLabel } from '../lib/algorithms';
import { formatDuration } from '../lib/format';

interface WorkChartProps {
  algorithm: AlgorithmId;
  records: BrokenKey[];
}

const WIDTH = 420;
const HEIGHT = 460;
const PADDING = { top: 30, right: 18, bottom: 50, left: 58 };
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right;
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;
const MIN_BITS = 4;
// performance.now() is clamped to ~0.1 ms in browsers, so 0.1 ms is the
// honest floor for this chart. Anything faster sits on the floor.
const Y_MIN = 1e-1;
const Y_MAX = 1e7;
const Y_MIN_LOG = Math.log10(Y_MIN);
const Y_MAX_LOG = Math.log10(Y_MAX);

function yFor(milliseconds: number): number {
  const clamped = Math.min(Y_MAX, Math.max(Y_MIN, milliseconds));
  const ratio = (Math.log10(clamped) - Y_MIN_LOG) / (Y_MAX_LOG - Y_MIN_LOG);
  return PADDING.top + PLOT_HEIGHT * (1 - ratio);
}

function xFor(bits: number, maxBits: number): number {
  const ratio = (bits - MIN_BITS) / Math.max(1, maxBits - MIN_BITS);
  return PADDING.left + PLOT_WIDTH * ratio;
}

function axisDuration(milliseconds: number): string {
  if (milliseconds < 1) return `${Math.round(milliseconds * 1_000)}µs`;
  if (milliseconds < 1_000) return `${milliseconds}ms`;
  if (milliseconds < 60_000) return `${milliseconds / 1_000}s`;

  if (milliseconds < 3_600_000) {
    return `${Math.round(milliseconds / 60_000)}m`;
  }

  return `${(milliseconds / 3_600_000).toFixed(1)}h`;
}

export function WorkChart({ algorithm, records }: WorkChartProps) {
  const chronological = useMemo(() => [...records].reverse(), [records]);
  const sizeAxisLabel =
    algorithm === 'rsa' ? 'key size (bits)' : 'scalar size (bits)';
  const measuredMaxBits =
    chronological.length === 0
      ? MIN_BITS
      : Math.max(...chronological.map((record) => record.bits));
  const axisMaxBits = Math.max(16, measuredMaxBits);
  const xMax = Math.max(20, axisMaxBits + 2);
  const bottom = PADDING.top + PLOT_HEIGHT;

  const points = chronological.map((record) => ({
    record,
    x: xFor(record.bits, xMax),
    y: yFor(record.durationMs),
  }));

  const polyline = points
    .map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`)
    .join(' ');

  const areaPoints =
    points.length > 1
      ? `${points[0].x.toFixed(2)},${bottom} ${polyline} ${points[
          points.length - 1
        ].x.toFixed(2)},${bottom}`
      : '';

  const lastPoint = points[points.length - 1];

  const xTicks = useMemo(() => {
    const span = xMax - MIN_BITS;
    const step = span <= 16 ? 2 : span <= 40 ? 4 : span <= 80 ? 8 : span <= 160 ? 16 : 32;
    const ticks: number[] = [];

    for (let bits = MIN_BITS; bits <= xMax; bits += step) {
      ticks.push(bits);
    }

    const lastTick = ticks[ticks.length - 1];
    if (lastTick !== xMax && xMax - lastTick >= step / 2) {
      ticks.push(xMax);
    }
    return ticks;
  }, [xMax]);

  const yTicks = useMemo(() => {
    const ticks: Array<{ exponent: number; value: number; y: number; labeled: boolean }> = [];

    for (let exponent = -1; exponent <= 7; exponent += 1) {
      const value = 10 ** exponent;
      ticks.push({
        exponent,
        value,
        y: yFor(value),
        labeled: (exponent + 1) % 2 === 0,
      });
    }

    return ticks;
  }, []);

  const lastLabelX = lastPoint
    ? lastPoint.x > WIDTH - 220
      ? lastPoint.x - 12
      : lastPoint.x + 12
    : 0;
  const lastLabelAnchor = lastPoint && lastPoint.x > WIDTH - 220 ? 'end' : 'start';
  const lastLabelY = lastPoint
    ? lastPoint.y < PADDING.top + 30
      ? lastPoint.y + 24
      : lastPoint.y - 14
    : 0;

  return (
    <section className="chart-panel" aria-labelledby="chart-title">
      <header className="chart-panel__head">
        <div>
          <h2 className="chart-panel__title" id="chart-title">
            Measured crack time
          </h2>
        </div>
      </header>

      <div className="chart-panel__canvas">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`Crack time for ${records.length} broken keys, from ${keyLabel(
            algorithm,
            MIN_BITS,
          )} to ${keyLabel(algorithm, measuredMaxBits)}.`}
        >
          <defs>
            <linearGradient id="chart-area-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255, 179, 71, 0.24)" />
              <stop offset="100%" stopColor="rgba(255, 179, 71, 0)" />
            </linearGradient>
          </defs>

          <text className="chart-axis-title" x={PADDING.left} y={18}>
            crack time
          </text>
          <text className="chart-axis-title chart-axis-title--end" x={WIDTH - PADDING.right} y={18}>
            log scale
          </text>

          {yTicks.map((tick) => (
            <g key={tick.exponent}>
              <line
                className={`chart-grid ${tick.labeled ? 'chart-grid--major' : ''}`}
                x1={PADDING.left}
                y1={tick.y}
                x2={WIDTH - PADDING.right}
                y2={tick.y}
              />
              {tick.labeled && (
                <text
                  className="chart-tick-label chart-tick-label--y"
                  x={PADDING.left - 12}
                  y={tick.y + 4}
                  textAnchor="end"
                >
                  {axisDuration(tick.value)}
                </text>
              )}
            </g>
          ))}

          {xTicks.map((bits) => {
            const x = xFor(bits, xMax);
            return (
              <g key={bits}>
                <line
                  className="chart-grid chart-grid--vertical"
                  x1={x}
                  y1={PADDING.top}
                  x2={x}
                  y2={bottom}
                />
                <text
                  className="chart-tick-label"
                  x={x}
                  y={bottom + 24}
                  textAnchor="middle"
                >
                  {bits}
                </text>
              </g>
            );
          })}

          <text
            className="chart-axis-label"
            x={PADDING.left + PLOT_WIDTH / 2}
            y={HEIGHT - 8}
            textAnchor="middle"
          >
            {sizeAxisLabel}
          </text>

          {points.length > 1 && <polygon className="chart-area" points={areaPoints} />}

          {points.length > 1 && <polyline className="chart-line" points={polyline} />}

          {points.map((point) => (
            <circle
              key={`${point.record.bits}-${point.record.completedAt}`}
              className={`chart-point ${
                point === lastPoint ? 'chart-point--last' : ''
              }`}
              cx={point.x}
              cy={point.y}
              r={point === lastPoint ? 5 : 2.6}
            >
              <title>
                {`${keyLabel(algorithm, point.record.bits)}: ${formatDuration(
                  point.record.durationMs,
                )} · ${point.record.method}`}
              </title>
            </circle>
          ))}

          {points.length === 0 && (
            <text
              className="chart-empty"
              x={PADDING.left + PLOT_WIDTH / 2}
              y={PADDING.top + PLOT_HEIGHT / 2}
              textAnchor="middle"
            >
              Awaiting the first break…
            </text>
          )}

          {lastPoint && (
            <text
              className="chart-last-label"
              x={lastLabelX}
              y={lastLabelY}
              textAnchor={lastLabelAnchor}
            >
              {`${keyLabel(algorithm, lastPoint.record.bits)} · ${formatDuration(
                lastPoint.record.durationMs,
              )}`}
            </text>
          )}
        </svg>
      </div>

      <footer className="chart-panel__foot">
        <span>
          {records.length === 0
            ? 'No data yet'
            : `${records.length} keys measured, ${keyLabel(algorithm, MIN_BITS)} → ${keyLabel(
                algorithm,
                measuredMaxBits,
              )}.`}
        </span>
      </footer>
    </section>
  );
}
