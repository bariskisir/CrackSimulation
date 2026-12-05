export type AlgorithmId = 'rsa' | 'ed25519' | 'ecdsa';

export const START_BITS = 4;

export type CrackerPhase = 'booting' | 'cracking' | 'broken' | 'error';

export interface RsaRecord {
  algorithm: 'rsa';
  bits: number;
  n: string;
  e: string;
  p: string;
  q: string;
  phi: string;
  d: string;
  pBits: number;
  qBits: number;
  digits: number;
  durationMs: number;
  iterations: number;
  method: string;
  completedAt: number;
}

export interface Ed25519Record {
  algorithm: 'ed25519';
  bits: number;
  publicKey: string;
  scalar: string;
  durationMs: number;
  iterations: number;
  method: string;
  completedAt: number;
}

export interface EcdsaRecord {
  algorithm: 'ecdsa';
  bits: number;
  publicKey: string;
  scalar: string;
  durationMs: number;
  iterations: number;
  method: string;
  completedAt: number;
}

export type BrokenKey = RsaRecord | Ed25519Record | EcdsaRecord;

export interface RsaTarget {
  algorithm: 'rsa';
  bits: number;
  n: string;
  e: string;
  startedAt: number;
  status: 'cracking' | 'broken';
  broken?: RsaRecord;
}

export interface Ed25519Target {
  algorithm: 'ed25519';
  bits: number;
  publicKey: string;
  startedAt: number;
  status: 'cracking' | 'broken';
  broken?: Ed25519Record;
}

export interface EcdsaTarget {
  algorithm: 'ecdsa';
  bits: number;
  publicKey: string;
  startedAt: number;
  status: 'cracking' | 'broken';
  broken?: EcdsaRecord;
}

export type TargetView = RsaTarget | Ed25519Target | EcdsaTarget;

export interface CrackProgress {
  iterations: number;
  method: string;
  elapsedMs: number;
}

export interface WorkerCrackRequest {
  type: 'crack';
  bits: number;
}

export type WorkerRequest = WorkerCrackRequest;

export interface WorkerProgressMessage {
  type: 'progress';
  iterations: number;
  method: string;
  elapsedMs: number;
}

export interface RsaWorkerTargetMessage {
  type: 'target';
  algorithm: 'rsa';
  bits: number;
  n: string;
  e: string;
}

export interface Ed25519WorkerTargetMessage {
  type: 'target';
  algorithm: 'ed25519';
  bits: number;
  publicKey: string;
}

export interface EcdsaWorkerTargetMessage {
  type: 'target';
  algorithm: 'ecdsa';
  bits: number;
  publicKey: string;
}

export type WorkerTargetMessage =
  | RsaWorkerTargetMessage
  | Ed25519WorkerTargetMessage
  | EcdsaWorkerTargetMessage;

export interface RsaWorkerBrokenMessage {
  type: 'broken';
  algorithm: 'rsa';
  bits: number;
  n: string;
  e: string;
  p: string;
  q: string;
  phi: string;
  d: string;
  pBits: number;
  qBits: number;
  iterations: number;
  durationMs: number;
  method: string;
}

export interface Ed25519WorkerBrokenMessage {
  type: 'broken';
  algorithm: 'ed25519';
  bits: number;
  publicKey: string;
  scalar: string;
  iterations: number;
  durationMs: number;
  method: string;
}

export interface EcdsaWorkerBrokenMessage {
  type: 'broken';
  algorithm: 'ecdsa';
  bits: number;
  publicKey: string;
  scalar: string;
  iterations: number;
  durationMs: number;
  method: string;
}

export type WorkerBrokenMessage =
  | RsaWorkerBrokenMessage
  | Ed25519WorkerBrokenMessage
  | EcdsaWorkerBrokenMessage;

export interface WorkerErrorMessage {
  type: 'error';
  bits: number;
  message: string;
}

export type WorkerResponse =
  | WorkerTargetMessage
  | WorkerProgressMessage
  | WorkerBrokenMessage
  | WorkerErrorMessage;
