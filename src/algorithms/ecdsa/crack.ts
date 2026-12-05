import { modInverse, randomBigIntBelow } from '../../lib/bigint';
import {
  BASE_POINT,
  FIELD_PRIME,
  type AffinePoint,
  type JacobianPoint,
  addPoints,
  batchToAffine,
  negatePoint,
  pointEquals,
  scalarMultiply,
  scalarMultiplyAffine,
  toJacobian,
} from './curve';

export interface ScalarCrackProgress {
  iterations: number;
  method: string;
}

export interface ScalarCrackResult {
  scalar: bigint;
  iterations: number;
  method: string;
}

const BSGS_LIMIT = 36;
const REPORT_INTERVAL = 2_048;
const KANGAROO_ATTEMPTS = 16;

interface JumpSet {
  sizes: bigint[];
  points: AffinePoint[];
}

function mod(value: bigint): bigint {
  const result = value % FIELD_PRIME;
  return result >= 0n ? result : result + FIELD_PRIME;
}

/** Unique key for an affine point, without a modular inverse. */
function pointKey(point: AffinePoint): bigint {
  return (point.x << 1n) | (point.y & 1n);
}

function reportProgress(
  iterations: number,
  method: string,
  onProgress: (progress: ScalarCrackProgress) => void,
  lastReported: { value: number },
): void {
  if (iterations - lastReported.value < REPORT_INTERVAL) return;
  lastReported.value = iterations;
  onProgress({ iterations, method });
}

/**
 * Deterministic baby-step giant-step solve on the real P-384 curve. Used while
 * the square root of the scalar range fits comfortably in memory.
 */
function crackWithBsgs(
  publicPoint: AffinePoint,
  bits: number,
  onProgress: (progress: ScalarCrackProgress) => void,
): ScalarCrackResult {
  const method = 'Baby-step giant-step (P-384 ECDLP)';
  const range = 1n << BigInt(bits);
  const width = Number(1n << BigInt(Math.ceil(bits / 2)));
  const babySteps = new Map<bigint, number>();
  const lastReported = { value: 0 };
  const chunkSize = 4_096;

  let iterations = 0;
  let current = toJacobian(BASE_POINT);
  const basePoint = toJacobian(BASE_POINT);

  // Baby steps cover 1G … width·G. Jacobian coordinates keep the loop
  // inverse-free; chunks are batch-normalized to affine points.
  for (let base = 0; base < width; base += chunkSize) {
    const size = Math.min(chunkSize, width - base);
    const chunk = new Array<JacobianPoint>(size);

    for (let index = 0; index < size; index += 1) {
      chunk[index] = current;
      current = addPoints(current, basePoint);
      iterations += 1;
      reportProgress(iterations, method, onProgress, lastReported);
    }

    const affine = batchToAffine(chunk);
    for (let index = 0; index < size; index += 1) {
      babySteps.set(pointKey(affine[index]), base + index + 1);
    }
  }

  const step = BigInt(width);
  const giantStep = scalarMultiply(toJacobian(BASE_POINT), step);
  const negativeGiantStep = negatePoint(giantStep);

  let giantPoint = toJacobian(publicPoint);

  for (let base = 0; base < width; base += chunkSize) {
    const size = Math.min(chunkSize, width - base);
    const chunk = new Array<JacobianPoint>(size);

    for (let index = 0; index < size; index += 1) {
      chunk[index] = giantPoint;
      giantPoint = addPoints(giantPoint, negativeGiantStep);
    }

    const affine = batchToAffine(chunk);

    for (let index = 0; index < size; index += 1) {
      const baby = babySteps.get(pointKey(affine[index]));

      if (baby !== undefined) {
        const candidate = BigInt(baby) + BigInt(base + index) * step;

        if (candidate > 0n && candidate < range) {
          const check = scalarMultiplyAffine(BASE_POINT, candidate);
          if (pointEquals(check, publicPoint)) {
            onProgress({ iterations, method });
            return { scalar: candidate, iterations, method };
          }
        }
      }

      iterations += 1;
      reportProgress(iterations, method, onProgress, lastReported);
    }
  }

  throw new Error('The discrete-log search did not converge');
}

function jumpIndex(point: AffinePoint, count: number): number {
  return Number((point.x + point.y * 31n) % BigInt(count));
}

function buildJumps(bits: number): JumpSet {
  const root = 1n << BigInt(Math.floor(bits / 2));
  const offset = root / 2n;
  const count = Math.max(8, Math.floor(bits / 2) + 2);

  const sizes: bigint[] = [];
  const points: AffinePoint[] = [];

  for (let index = 0; index < count; index += 1) {
    const size = offset + (1n << BigInt(index));
    sizes.push(size);
    points.push(scalarMultiplyAffine(BASE_POINT, size));
  }

  return { sizes, points };
}

/** Affine addition used by the kangaroo walk. */
function addAffinePoints(
  a: AffinePoint,
  b: AffinePoint,
): AffinePoint | null {
  if (a.x === b.x) {
    if ((a.y + b.y) % FIELD_PRIME === 0n) return null;
    if (a.y === 0n) return null;

    const numerator = mod(3n * a.x * a.x - 3n);
    const denominator = mod(2n * a.y);
    const slope = mod(numerator * modInverse(denominator, FIELD_PRIME));
    const x = mod(slope * slope - 2n * a.x);
    const y = mod(slope * (a.x - x) - a.y);
    return { x, y };
  }

  const dx = mod(b.x - a.x);
  const slope = mod((b.y - a.y) * modInverse(dx, FIELD_PRIME));
  const x = mod(slope * slope - a.x - b.x);
  const y = mod(slope * (a.x - x) - a.y);
  return { x, y };
}

function crackWithKangaroo(
  publicPoint: AffinePoint,
  bits: number,
  onProgress: (progress: ScalarCrackProgress) => void,
): ScalarCrackResult {
  const method = "Pollard's kangaroo (P-384 ECDLP)";
  const range = 1n << BigInt(bits);
  const root = 1n << BigInt(Math.floor(bits / 2));
  const midpoint = range >> 1n;
  const { sizes, points } = buildJumps(bits);
  const jumpCount = sizes.length;
  const tameSteps = Math.max(8, 2 * Number(root));
  const maxWildSteps = tameSteps * 8;

  let iterations = 0;
  let lastReported = 0;

  const report = () => {
    if (iterations - lastReported < REPORT_INTERVAL) return;
    lastReported = iterations;
    onProgress({ iterations, method });
  };

  for (let attempt = 0; attempt < KANGAROO_ATTEMPTS; attempt += 1) {
    const offset = attempt === 0 ? 0n : randomBigIntBelow(root);
    const start = (midpoint + offset) % range;

    let tamePoint = scalarMultiplyAffine(BASE_POINT, start);
    let tameDistance = 0n;
    let failed = false;

    for (let step = 0; step < tameSteps; step += 1) {
      const index = jumpIndex(tamePoint, jumpCount);
      const next = addAffinePoints(tamePoint, points[index]);

      if (!next) {
        failed = true;
        break;
      }

      tamePoint = next;
      tameDistance += sizes[index];
      iterations += 1;
      report();
    }

    if (failed) continue;

    let wildPoint = publicPoint;
    let wildDistance = 0n;

    for (let step = 0; step < maxWildSteps; step += 1) {
      if (pointEquals(wildPoint, tamePoint)) {
        const candidate = start + tameDistance - wildDistance;

        if (candidate > 0n && candidate < range) {
          const check = scalarMultiplyAffine(BASE_POINT, candidate);
          if (pointEquals(check, publicPoint)) {
            onProgress({ iterations, method });
            return { scalar: candidate, iterations, method };
          }
        }
      }

      const index = jumpIndex(wildPoint, jumpCount);
      const next = addAffinePoints(wildPoint, points[index]);

      if (!next) {
        failed = true;
        break;
      }

      wildPoint = next;
      wildDistance += sizes[index];
      iterations += 1;
      report();
    }

    if (failed) continue;
  }

  throw new Error('The discrete-log search did not converge');
}

/**
 * Recovers a secret scalar from the interval [1, 2^bits) on the real P-384
 * curve. Small levels use deterministic BSGS; larger levels use Pollard's
 * kangaroo to keep memory flat.
 */
export function crackWeakScalar(
  publicPoint: AffinePoint,
  bits: number,
  onProgress: (progress: ScalarCrackProgress) => void,
): ScalarCrackResult {
  if (bits < 2) throw new Error('A weak scalar needs at least two bits');

  if (bits <= BSGS_LIMIT) {
    return crackWithBsgs(publicPoint, bits, onProgress);
  }

  return crackWithKangaroo(publicPoint, bits, onProgress);
}
