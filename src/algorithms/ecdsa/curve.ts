import { modInverse, randomBigIntBelow } from '../../lib/bigint';

/**
 * Real NIST P-384 (secp384r1) arithmetic.
 *
 * The simulation generates ECDSA keys from deliberately small private scalars.
 * Every point operation and every recovered key is real P-384 math.
 */
export const FIELD_PRIME =
  0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000ffffffffn;

export const GROUP_ORDER =
  0xffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973n;

export const CURVE_B =
  0xb3312fa7e23ee7e4988e056be3f82d19181d9c6efe8141120314088f5013875ac656398d8a2ed19d2a85c8edd3ec2aefn;

export interface AffinePoint {
  x: bigint;
  y: bigint;
}

export interface JacobianPoint {
  x: bigint;
  y: bigint;
  z: bigint;
}

export const JACOBIAN_INFINITY: JacobianPoint = { x: 1n, y: 1n, z: 0n };

export const BASE_POINT: AffinePoint = {
  x: 0xaa87ca22be8b05378eb1c71ef320ad746e1d3b628ba79b9859f741e082542a385502f25dbf55296c3a545e3872760ab7n,
  y: 0x3617de4a96262c6f5d9e98bf9292dc29f8f41dbd289a147ce9da3113b5f0b8c00a60b1ce1d7e819d7a431d7c90ea0e5fn,
};

function mod(value: bigint): bigint {
  const result = value % FIELD_PRIME;
  return result >= 0n ? result : result + FIELD_PRIME;
}

export function pointEquals(a: AffinePoint, b: AffinePoint): boolean {
  return a.x === b.x && a.y === b.y;
}

export function isInfinity(point: JacobianPoint): boolean {
  return point.z === 0n;
}

export function toJacobian(point: AffinePoint): JacobianPoint {
  return { x: point.x, y: point.y, z: 1n };
}

export function toAffine(point: JacobianPoint): AffinePoint {
  if (isInfinity(point)) {
    throw new Error('The point at infinity has no affine form');
  }

  const zInverse = modInverse(point.z, FIELD_PRIME);
  const zInverse2 = (zInverse * zInverse) % FIELD_PRIME;

  return {
    x: (point.x * zInverse2) % FIELD_PRIME,
    y: (((point.y * zInverse2) % FIELD_PRIME) * zInverse) % FIELD_PRIME,
  };
}

export function negatePoint(point: JacobianPoint): JacobianPoint {
  return {
    x: point.x,
    y: point.y === 0n ? 0n : FIELD_PRIME - point.y,
    z: point.z,
  };
}

/** Jacobian doubling for y² = x³ − 3x + b. */
export function doublePoint(point: JacobianPoint): JacobianPoint {
  if (isInfinity(point) || point.y === 0n) return JACOBIAN_INFINITY;

  const delta = (point.z * point.z) % FIELD_PRIME;
  const gamma = (point.y * point.y) % FIELD_PRIME;
  const beta = (point.x * gamma) % FIELD_PRIME;
  const alpha =
    (3n * mod((point.x - delta) * (point.x + delta))) % FIELD_PRIME;

  const x = mod(alpha * alpha - 8n * beta);
  const z = mod(
    (point.y + point.z) * (point.y + point.z) - gamma - delta,
  );
  const y = mod(alpha * (4n * beta - x) - 8n * gamma * gamma);

  return { x, y, z };
}

/** General Jacobian addition for y² = x³ − 3x + b. */
export function addPoints(
  a: JacobianPoint,
  b: JacobianPoint,
): JacobianPoint {
  if (isInfinity(a)) return b;
  if (isInfinity(b)) return a;

  const z1z1 = (a.z * a.z) % FIELD_PRIME;
  const z2z2 = (b.z * b.z) % FIELD_PRIME;
  const u1 = (a.x * z2z2) % FIELD_PRIME;
  const u2 = (b.x * z1z1) % FIELD_PRIME;
  const s1 = (((a.y * b.z) % FIELD_PRIME) * z2z2) % FIELD_PRIME;
  const s2 = (((b.y * a.z) % FIELD_PRIME) * z1z1) % FIELD_PRIME;

  if (u1 === u2) {
    if (s1 !== s2) return JACOBIAN_INFINITY;
    return doublePoint(a);
  }

  const h = mod(u2 - u1);
  const r = mod(s2 - s1);
  const hh = (h * h) % FIELD_PRIME;
  const hhh = (hh * h) % FIELD_PRIME;
  const v = (u1 * hh) % FIELD_PRIME;

  const x = mod(r * r - hhh - 2n * v);
  const y = mod(r * (v - x) - s1 * hhh);
  const z = (((a.z * b.z) % FIELD_PRIME) * h) % FIELD_PRIME;

  return { x, y, z };
}

export function scalarMultiply(
  point: JacobianPoint,
  scalar: bigint,
): JacobianPoint {
  if (scalar < 0n) throw new Error('Scalar must be non-negative');

  let result = JACOBIAN_INFINITY;
  let addend = point;
  let remaining = scalar;

  while (remaining > 0n) {
    if ((remaining & 1n) === 1n) {
      result = addPoints(result, addend);
    }
    addend = doublePoint(addend);
    remaining >>= 1n;
  }

  return result;
}

export function scalarMultiplyAffine(
  point: AffinePoint,
  scalar: bigint,
): AffinePoint {
  return toAffine(scalarMultiply(toJacobian(point), scalar));
}

/** Montgomery batch inversion: one field inverse for the whole array. */
export function batchToAffine(points: JacobianPoint[]): AffinePoint[] {
  if (points.length === 0) return [];

  const prefixes = new Array<bigint>(points.length);
  let product = 1n;

  for (let index = 0; index < points.length; index += 1) {
    prefixes[index] = product;
    if (!isInfinity(points[index])) {
      product = (product * points[index].z) % FIELD_PRIME;
    }
  }

  let inverse = modInverse(product, FIELD_PRIME);
  const result = new Array<AffinePoint>(points.length);

  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];

    if (isInfinity(point)) {
      result[index] = { x: 0n, y: 0n };
      continue;
    }

    const zInverse = (inverse * prefixes[index]) % FIELD_PRIME;
    inverse = (inverse * point.z) % FIELD_PRIME;
    const zInverse2 = (zInverse * zInverse) % FIELD_PRIME;

    result[index] = {
      x: (point.x * zInverse2) % FIELD_PRIME,
      y: (((point.y * zInverse2) % FIELD_PRIME) * zInverse) % FIELD_PRIME,
    };
  }

  return result;
}

/** SEC 1 compressed encoding: 0x02/0x03 followed by the 48-byte x. */
export function encodePoint(point: AffinePoint): string {
  const bytes = new Uint8Array(49);
  bytes[0] = (point.y & 1n) === 1n ? 0x03 : 0x02;

  let x = point.x;
  for (let index = 48; index >= 1; index -= 1) {
    bytes[index] = Number(x & 0xffn);
    x >>= 8n;
  }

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
    if (scalar > 0n && scalar < GROUP_ORDER) return scalar;
  }
}

export interface WeakKey {
  bits: number;
  scalar: bigint;
  point: AffinePoint;
  publicKey: string;
}

/**
 * Creates a real P-384 ECDSA key from a secret scalar bounded by `bits`.
 * A standard key would use a 384-bit scalar instead.
 */
export function generateWeakKey(bits: number): WeakKey {
  const scalar = randomWeakScalar(bits);
  const point = scalarMultiplyAffine(BASE_POINT, scalar);

  return {
    bits,
    scalar,
    point,
    publicKey: encodePoint(point),
  };
}
