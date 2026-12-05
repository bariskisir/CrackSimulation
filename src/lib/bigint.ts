/**
 * Small, dependency-free BigInt toolkit used by the factorization engine.
 * Everything here is deterministic except the random helpers.
 */

export function bitLength(value: bigint): number {
  if (value <= 0n) return 0;
  return value.toString(2).length;
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}

export function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  if (modulus === 1n) return 0n;

  let result = 1n;
  let factor = base % modulus;
  let power = exponent;

  while (power > 0n) {
    if ((power & 1n) === 1n) {
      result = (result * factor) % modulus;
    }
    power >>= 1n;
    factor = (factor * factor) % modulus;
  }

  return result;
}

export function modInverse(value: bigint, modulus: bigint): bigint {
  let oldR = value % modulus;
  let r = modulus;
  let oldS = 1n;
  let s = 0n;

  while (r !== 0n) {
    const quotient = oldR / r;
    [oldR, r] = [r, oldR - quotient * r];
    [oldS, s] = [s, oldS - quotient * s];
  }

  if (oldR !== 1n) {
    throw new Error('Value has no modular inverse');
  }

  return ((oldS % modulus) + modulus) % modulus;
}

export function integerSqrt(value: bigint): bigint {
  if (value < 0n) throw new Error('Square root of a negative value');
  if (value < 2n) return value;

  let x = 1n << BigInt((bitLength(value) + 1) >> 1);
  let y = (x + value / x) >> 1n;

  while (y < x) {
    x = y;
    y = (x + value / x) >> 1n;
  }

  return x;
}

export function randomBigIntBits(bits: number): bigint {
  if (bits <= 0) return 0n;

  const bytes = new Uint8Array(Math.ceil(bits / 8));
  crypto.getRandomValues(bytes);

  const excess = bytes.length * 8 - bits;
  if (excess > 0) {
    bytes[0] &= 0xff >> excess;
  }

  let result = 0n;
  for (const byte of bytes) {
    result = (result << 8n) | BigInt(byte);
  }

  return result;
}

export function randomOddWithBitLength(bits: number): bigint {
  if (bits < 2) throw new Error('A prime needs at least two bits');
  return randomBigIntBits(bits) | (1n << BigInt(bits - 1)) | 1n;
}

export function randomBigIntBelow(limit: bigint): bigint {
  if (limit <= 0n) throw new Error('Limit must be positive');

  const range = limit;
  const bits = bitLength(range - 1n);
  let candidate = randomBigIntBits(bits);

  while (candidate >= range) {
    candidate = randomBigIntBits(bits);
  }

  return candidate;
}
