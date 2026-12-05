import type { AlgorithmId } from './types';

export interface AlgorithmMeta {
  id: AlgorithmId;
  tabLabel: string;
  keyPrefix: string;
  title: string;
  targetFieldShort: string;
  expectedWorkLabel: string;
  workExponent: (bits: number) => string;
}

export const ALGORITHMS: AlgorithmMeta[] = [
  {
    id: 'rsa',
    tabLabel: 'RSA',
    keyPrefix: 'RSA',
    title: 'RSA',
    targetFieldShort: 'modulus',
    expectedWorkLabel: 'Expected rho steps',
    workExponent: (bits) => (bits / 4).toFixed(bits % 4 === 0 ? 0 : 1),
  },
  {
    id: 'ed25519',
    tabLabel: 'Ed25519',
    keyPrefix: 'ED',
    title: 'Ed25519',
    targetFieldShort: 'public key',
    expectedWorkLabel: 'Expected DLP steps',
    workExponent: (bits) => (bits / 2).toFixed(bits % 2 === 0 ? 0 : 1),
  },
  {
    id: 'ecdsa',
    tabLabel: 'ECDSA',
    keyPrefix: 'ECDSA',
    title: 'ECDSA P-384',
    targetFieldShort: 'public key',
    expectedWorkLabel: 'Expected DLP steps',
    workExponent: (bits) => (bits / 2).toFixed(bits % 2 === 0 ? 0 : 1),
  },
];

export const ALGORITHM_META: Record<AlgorithmId, AlgorithmMeta> = {
  rsa: ALGORITHMS[0],
  ed25519: ALGORITHMS[1],
  ecdsa: ALGORITHMS[2],
};

export function keyLabel(algorithm: AlgorithmId, bits: number): string {
  return `${ALGORITHM_META[algorithm].keyPrefix}-${bits}`;
}
