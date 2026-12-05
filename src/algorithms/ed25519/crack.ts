import { randomBigIntBelow } from '../../lib/bigint';
import {
  BASE_POINT,
  EXTENDED_IDENTITY,
  FIELD_PRIME,
  type CurvePoint,
  type ExtendedPoint,
  addExtended,
  addPoints,
  batchToAffine,
  pointEquals,
  scalarMultiply,
  toExtended,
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

const BSGS_LIMIT = 40;
const REPORT_INTERVAL = 2_048;
const KANGAROO_ATTEMPTS = 16;

interface JumpSet {
  sizes: bigint[];
  points: CurvePoint[];
}

/** Unique 256-bit key for an affine point, without a modular inverse. */
function pointKey(point: CurvePoint): bigint {
  return (point.y << 1n) | (point.x & 1n);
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
 * Deterministic baby-step giant-step solve on the real Ed25519 curve. Used for
 * the small and medium levels where the square root fits comfortably in memory.
 */
function crackWithBsgs(
  publicPoint: CurvePoint,
  bits: number,
  onProgress: (progress: ScalarCrackProgress) => void,
): ScalarCrackResult {
  const method = 'Baby-step giant-step (ECDLP)';
  const range = 1n << BigInt(bits);
  const width = Number(1n << BigInt(Math.ceil(bits / 2)));
  const babySteps = new Map<bigint, number>();
  const lastReported = { value: 0 };
  const chunkSize = 4_096;

  let iterations = 0;
  let current = EXTENDED_IDENTITY;
  const baseExtended = toExtended(BASE_POINT);

  // Extended coordinates keep the baby-step loop inverse-free. Chunks are
  // batch-normalized, so one field inversion serves thousands of points.
  for (let base = 0; base < width; base += chunkSize) {
    const size = Math.min(chunkSize, width - base);
    const chunk = new Array<ExtendedPoint>(size);

    for (let index = 0; index < size; index += 1) {
      chunk[index] = current;
      current = addExtended(current, baseExtended);
      iterations += 1;
      reportProgress(iterations, method, onProgress, lastReported);
    }

    const affine = batchToAffine(chunk);
    for (let index = 0; index < size; index += 1) {
      babySteps.set(pointKey(affine[index]), base + index);
    }
  }

  const step = BigInt(width);
  const giantStep = scalarMultiply(BASE_POINT, step);
  const negativeGiantStep: ExtendedPoint = toExtended({
    x: giantStep.x === 0n ? 0n : FIELD_PRIME - giantStep.x,
    y: giantStep.y,
  });

  let giantPoint = toExtended(publicPoint);

  for (let base = 0; base < width; base += chunkSize) {
    const size = Math.min(chunkSize, width - base);
    const chunk = new Array<ExtendedPoint>(size);

    for (let index = 0; index < size; index += 1) {
      chunk[index] = giantPoint;
      giantPoint = addExtended(giantPoint, negativeGiantStep);
    }

    const affine = batchToAffine(chunk);

    for (let index = 0; index < size; index += 1) {
      const baby = babySteps.get(pointKey(affine[index]));

      if (baby !== undefined) {
        const candidate = BigInt(baby) + BigInt(base + index) * step;

        if (candidate > 0n && candidate < range) {
          const check = scalarMultiply(BASE_POINT, candidate);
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

function jumpIndex(point: CurvePoint, count: number): number {
  return Number((point.x + point.y * 31n) % BigInt(count));
}

function buildJumps(bits: number): JumpSet {
  const root = 1n << BigInt(Math.floor(bits / 2));
  const offset = root / 2n;
  const count = Math.max(8, Math.floor(bits / 2) + 2);

  const sizes: bigint[] = [];
  const points: CurvePoint[] = [];

  for (let index = 0; index < count; index += 1) {
    const size = offset + (1n << BigInt(index));
    sizes.push(size);
    points.push(scalarMultiply(BASE_POINT, size));
  }

  return { sizes, points };
}

function crackWithKangaroo(
  publicPoint: CurvePoint,
  bits: number,
  onProgress: (progress: ScalarCrackProgress) => void,
): ScalarCrackResult {
  const method = "Pollard's kangaroo (ECDLP)";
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

    let tamePoint = scalarMultiply(BASE_POINT, start);
    let tameDistance = 0n;

    for (let step = 0; step < tameSteps; step += 1) {
      const index = jumpIndex(tamePoint, jumpCount);
      tamePoint = addPoints(tamePoint, points[index]);
      tameDistance += sizes[index];
      iterations += 1;
      report();
    }

    let wildPoint = publicPoint;
    let wildDistance = 0n;

    for (let step = 0; step < maxWildSteps; step += 1) {
      if (pointEquals(wildPoint, tamePoint)) {
        const candidate = start + tameDistance - wildDistance;

        if (candidate > 0n && candidate < range) {
          const check = scalarMultiply(BASE_POINT, candidate);
          if (pointEquals(check, publicPoint)) {
            onProgress({ iterations, method });
            return { scalar: candidate, iterations, method };
          }
        }
      }

      const index = jumpIndex(wildPoint, jumpCount);
      wildPoint = addPoints(wildPoint, points[index]);
      wildDistance += sizes[index];
      iterations += 1;
      report();
    }
  }

  throw new Error('The discrete-log search did not converge');
}

/**
 * Recovers a secret scalar from the interval [1, 2^bits) on the real Ed25519
 * curve. Small levels use deterministic BSGS; larger levels use Pollard's
 * kangaroo to keep memory flat.
 */
export function crackWeakScalar(
  publicPoint: CurvePoint,
  bits: number,
  onProgress: (progress: ScalarCrackProgress) => void,
): ScalarCrackResult {
  if (bits < 2) throw new Error('A weak scalar needs at least two bits');

  if (bits <= BSGS_LIMIT) {
    return crackWithBsgs(publicPoint, bits, onProgress);
  }

  return crackWithKangaroo(publicPoint, bits, onProgress);
}
