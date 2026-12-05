import { modInverse, randomBigIntBelow } from '../../lib/bigint';

/**
 * The actual Ed25519 curve and base point.
 *
 * The simulation generates public keys from deliberately small secret scalars.
 * That keeps the discrete logarithm tractable while every point operation is
 * still real Ed25519 arithmetic.
 */
export const FIELD_PRIME = (1n << 255n) - 19n;

export const GROUP_ORDER =
  (1n << 252n) + 27742317777372353535851937790883648493n;

const CURVE_D = mod(
  -121665n * modInverse(121666n, FIELD_PRIME),
);

export const BASE_POINT: CurvePoint = {
  x: 15112221349535400772501151409588531511454012693041857206046113283949847762202n,
  y: 46316835694926478169428394003475163141307993866256225615783033603165251855960n,
};

export interface CurvePoint {
  x: bigint;
  y: bigint;
}

export interface ExtendedPoint {
  x: bigint;
  y: bigint;
  z: bigint;
  t: bigint;
}

export const IDENTITY: CurvePoint = { x: 0n, y: 1n };
export const EXTENDED_IDENTITY: ExtendedPoint = {
  x: 0n,
  y: 1n,
  z: 1n,
  t: 0n,
};

const TWO_D = (2n * CURVE_D) % FIELD_PRIME;

function mod(value: bigint): bigint {
  const result = value % FIELD_PRIME;
  return result >= 0n ? result : result + FIELD_PRIME;
}

export function pointEquals(a: CurvePoint, b: CurvePoint): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * Complete twisted-Edwards addition for a = -1. The denominator is inverted
 * once for both coordinates.
 */
export function addPoints(a: CurvePoint, b: CurvePoint): CurvePoint {
  const x1y2 = (a.x * b.y) % FIELD_PRIME;
  const x2y1 = (b.x * a.y) % FIELD_PRIME;
  const y1y2 = (a.y * b.y) % FIELD_PRIME;
  const x1x2 = (a.x * b.x) % FIELD_PRIME;

  const t = (((CURVE_D * x1x2) % FIELD_PRIME) * y1y2) % FIELD_PRIME;
  const denominatorX = (1n + t) % FIELD_PRIME;
  const denominatorY = (1n - t + FIELD_PRIME) % FIELD_PRIME;
  const inverse = modInverse(
    (denominatorX * denominatorY) % FIELD_PRIME,
    FIELD_PRIME,
  );

  const xNumerator = (x1y2 + x2y1) % FIELD_PRIME;
  const yNumerator = (y1y2 + x1x2) % FIELD_PRIME;

  return {
    x: (((xNumerator * denominatorY) % FIELD_PRIME) * inverse) % FIELD_PRIME,
    y: (((yNumerator * denominatorX) % FIELD_PRIME) * inverse) % FIELD_PRIME,
  };
}

export function scalarMultiply(point: CurvePoint, scalar: bigint): CurvePoint {
  if (scalar < 0n) throw new Error('Scalar must be non-negative');

  let result = IDENTITY;
  let addend = point;
  let remaining = scalar;

  while (remaining > 0n) {
    if ((remaining & 1n) === 1n) {
      result = addPoints(result, addend);
    }
    addend = addPoints(addend, addend);
    remaining >>= 1n;
  }

  return result;
}

export function toExtended(point: CurvePoint): ExtendedPoint {
  return {
    x: point.x,
    y: point.y,
    z: 1n,
    t: (point.x * point.y) % FIELD_PRIME,
  };
}

export function toAffine(point: ExtendedPoint): CurvePoint {
  const inverse = modInverse(point.z, FIELD_PRIME);
  return {
    x: (point.x * inverse) % FIELD_PRIME,
    y: (point.y * inverse) % FIELD_PRIME,
  };
}

/** Complete extended-coordinate addition for a = -1. */
export function addExtended(a: ExtendedPoint, b: ExtendedPoint): ExtendedPoint {
  const aX = (a.y - a.x + FIELD_PRIME) % FIELD_PRIME;
  const bX = (b.y - b.x + FIELD_PRIME) % FIELD_PRIME;
  const aY = (a.y + a.x) % FIELD_PRIME;
  const bY = (b.y + b.x) % FIELD_PRIME;

  const aa = (aX * bX) % FIELD_PRIME;
  const bb = (aY * bY) % FIELD_PRIME;
  const cc = (((a.t * TWO_D) % FIELD_PRIME) * b.t) % FIELD_PRIME;
  const dd = (((a.z * 2n) % FIELD_PRIME) * b.z) % FIELD_PRIME;

  const e = (bb - aa + FIELD_PRIME) % FIELD_PRIME;
  const f = (dd - cc + FIELD_PRIME) % FIELD_PRIME;
  const g = (dd + cc) % FIELD_PRIME;
  const h = (bb + aa) % FIELD_PRIME;

  return {
    x: (e * f) % FIELD_PRIME,
    y: (g * h) % FIELD_PRIME,
    t: (e * h) % FIELD_PRIME,
    z: (f * g) % FIELD_PRIME,
  };
}

/** Extended-coordinate doubling for a = -1. */
export function doubleExtended(point: ExtendedPoint): ExtendedPoint {
  const xx = (point.x * point.x) % FIELD_PRIME;
  const yy = (point.y * point.y) % FIELD_PRIME;
  const zz = (point.z * point.z) % FIELD_PRIME;
  const xy = (point.x + point.y) % FIELD_PRIME;
  const e = (xy * xy - xx - yy + 2n * FIELD_PRIME) % FIELD_PRIME;
  const g = (yy - xx + FIELD_PRIME) % FIELD_PRIME;
  const f = (g - 2n * zz + 2n * FIELD_PRIME) % FIELD_PRIME;
  const h = (FIELD_PRIME - xx - yy + 2n * FIELD_PRIME) % FIELD_PRIME;

  return {
    x: (e * f) % FIELD_PRIME,
    y: (g * h) % FIELD_PRIME,
    t: (e * h) % FIELD_PRIME,
    z: (f * g) % FIELD_PRIME,
  };
}

export function scalarMultiplyExtended(
  point: ExtendedPoint,
  scalar: bigint,
): ExtendedPoint {
  if (scalar < 0n) throw new Error('Scalar must be non-negative');

  let result = EXTENDED_IDENTITY;
  let addend = point;
  let remaining = scalar;

  while (remaining > 0n) {
    if ((remaining & 1n) === 1n) {
      result = addExtended(result, addend);
    }
    addend = doubleExtended(addend);
    remaining >>= 1n;
  }

  return result;
}

/** Montgomery batch inversion: one field inverse for the whole array. */
export function batchToAffine(points: ExtendedPoint[]): CurvePoint[] {
  if (points.length === 0) return [];

  const prefixes = new Array<bigint>(points.length);
  let product = 1n;

  for (let index = 0; index < points.length; index += 1) {
    prefixes[index] = product;
    product = (product * points[index].z) % FIELD_PRIME;
  }

  let inverse = modInverse(product, FIELD_PRIME);
  const result = new Array<CurvePoint>(points.length);

  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    const zInverse = (inverse * prefixes[index]) % FIELD_PRIME;
    inverse = (inverse * point.z) % FIELD_PRIME;

    result[index] = {
      x: (point.x * zInverse) % FIELD_PRIME,
      y: (point.y * zInverse) % FIELD_PRIME,
    };
  }

  return result;
}

/** Standard Ed25519 encoding: little-endian y with the low bit of x on top. */
export function encodePoint(point: CurvePoint): string {
  const bytes = new Uint8Array(32);
  let y = point.y;

  for (let index = 0; index < 32; index += 1) {
    bytes[index] = Number(y & 0xffn);
    y >>= 8n;
  }

  bytes[31] |= Number((point.x & 1n) << 7n);

  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

export function randomWeakScalar(bits: number): bigint {
  if (bits < 2) throw new Error('A weak scalar needs at least two bits');
  const range = 1n << BigInt(bits);

  for (;;) {
    const scalar = randomBigIntBelow(range);
    if (scalar > 0n) return scalar;
  }
}

export interface WeakKey {
  bits: number;
  scalar: bigint;
  point: CurvePoint;
  publicKey: string;
}

/**
 * Creates a real Ed25519 public key from a secret scalar bounded by `bits`.
 * A standard Ed25519 key would use a 252-bit clamped scalar instead.
 */
export function generateWeakKey(bits: number): WeakKey {
  const scalar = randomWeakScalar(bits);
  const point = scalarMultiply(BASE_POINT, scalar);

  return {
    bits,
    scalar,
    point,
    publicKey: encodePoint(point),
  };
}
