import { bitLength, gcd, modInverse } from '../../lib/bigint';
import { isProbablePrime, randomPrime } from './primes';

export interface RsaKey {
  bits: number;
  n: bigint;
  e: bigint;
  d: bigint;
  p: bigint;
  q: bigint;
  phi: bigint;
}

const PUBLIC_EXPONENT_CANDIDATES = [65_537n, 3n, 5n, 17n, 257n];

function choosePublicExponent(phi: bigint): bigint {
  for (const candidate of PUBLIC_EXPONENT_CANDIDATES) {
    if (candidate > 1n && candidate < phi && gcd(candidate, phi) === 1n) {
      return candidate;
    }
  }

  let fallback = 3n;
  while (fallback < phi && gcd(fallback, phi) !== 1n) {
    fallback += 2n;
  }

  if (fallback >= phi) {
    throw new Error('Unable to choose a public exponent');
  }

  return fallback;
}

function buildKey(bits: number, p: bigint, q: bigint): RsaKey {
  if (p === q) throw new Error('RSA primes must be distinct');
  if (!isProbablePrime(p) || !isProbablePrime(q)) {
    throw new Error('RSA factors must be prime');
  }

  const n = p * q;
  if (bitLength(n) !== bits) {
    throw new Error('Modulus does not match the requested bit length');
  }

  const phi = (p - 1n) * (q - 1n);
  const e = choosePublicExponent(phi);
  const d = modInverse(e, phi);

  return { bits, n, e, d, p, q, phi };
}

/**
 * Generates a real RSA modulus of exactly `bits` bits from two distinct
 * odd primes. The smallest mathematically valid modulus is RSA-4: 3 × 5 = 15.
 */
export function generateRsaKey(bits: number): RsaKey {
  if (bits < 4) {
    throw new Error('The smallest RSA modulus with distinct odd primes is 4 bits');
  }

  if (bits === 4) {
    return buildKey(bits, 3n, 5n);
  }

  const pBits = Math.floor(bits / 2);
  const qBits = bits - pBits;
  const maxAttempts = 250_000;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const p = randomPrime(pBits);
    const q = randomPrime(qBits);

    if (p === q) continue;

    const n = p * q;
    if (bitLength(n) !== bits) continue;

    return buildKey(bits, p, q);
  }

  throw new Error(`Unable to generate an RSA-${bits} modulus`);
}
