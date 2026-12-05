import { modPow, randomBigIntBelow, randomOddWithBitLength } from '../../lib/bigint';

const SIEVE_LIMIT = 10_000;

function createSieve(limit: number): number[] {
  const composite = new Uint8Array(limit + 1);
  const primes: number[] = [];

  for (let candidate = 2; candidate <= limit; candidate += 1) {
    if (composite[candidate] === 1) continue;
    primes.push(candidate);
    for (let multiple = candidate * candidate; multiple <= limit; multiple += candidate) {
      composite[multiple] = 1;
    }
  }

  return primes;
}

export const SMALL_PRIMES = createSieve(SIEVE_LIMIT);
export const SMALL_PRIMES_BIGINT = SMALL_PRIMES.map((prime) => BigInt(prime));

const DETERMINISTIC_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
const RANDOM_BASE_COUNT = 16;
const TWO_TO_64 = 1n << 64n;

function isStrongProbablePrime(n: bigint, base: bigint): boolean {
  if (base % n === 0n) return true;

  let d = n - 1n;
  let powerOfTwo = 0;

  while ((d & 1n) === 0n) {
    d >>= 1n;
    powerOfTwo += 1;
  }

  let x = modPow(base, d, n);
  if (x === 1n || x === n - 1n) return true;

  for (let round = 1; round < powerOfTwo; round += 1) {
    x = (x * x) % n;
    if (x === n - 1n) return true;
    if (x === 1n) return false;
  }

  return false;
}

export function isProbablePrime(n: bigint): boolean {
  if (n < 2n) return false;
  if (n === 2n || n === 3n) return true;
  if (n % 2n === 0n) return false;

  for (const prime of SMALL_PRIMES_BIGINT) {
    if (prime === n) return true;
    if (n % prime === 0n) return false;
    if (prime * prime > n) return true;
  }

  for (const base of DETERMINISTIC_BASES) {
    if (base >= n) continue;
    if (!isStrongProbablePrime(n, base)) return false;
  }

  if (n < TWO_TO_64) return true;

  for (let round = 0; round < RANDOM_BASE_COUNT; round += 1) {
    const base = 2n + randomBigIntBelow(n - 3n);
    if (!isStrongProbablePrime(n, base)) return false;
  }

  return true;
}

export function randomPrime(bits: number): bigint {
  if (bits < 2) throw new Error('A prime needs at least two bits');

  for (;;) {
    const candidate = randomOddWithBitLength(bits);
    if (isProbablePrime(candidate)) return candidate;
  }
}
