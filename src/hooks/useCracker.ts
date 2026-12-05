import { useCallback, useEffect, useRef, useState } from 'react';
import { clearRecords, loadRecords, saveRecords } from '../lib/storage';
import {
  START_BITS,
  type AlgorithmId,
  type BrokenKey,
  type CrackProgress,
  type CrackerPhase,
  type EcdsaRecord,
  type Ed25519Record,
  type RsaRecord,
  type TargetView,
  type WorkerRequest,
  type WorkerResponse,
} from '../lib/types';

export interface CrackerState {
  phase: CrackerPhase;
  target: TargetView | null;
  records: BrokenKey[];
  progress: CrackProgress;
  error: string | null;
  reset: () => void;
  restart: () => void;
}

const INITIAL_PROGRESS: CrackProgress = {
  iterations: 0,
  method: 'Booting engine',
  elapsedMs: 0,
};

function highestBits(records: BrokenKey[]): number {
  return records.reduce(
    (maximum, record) => Math.max(maximum, record.bits),
    START_BITS - 1,
  );
}

export function useCracker(algorithm: AlgorithmId): CrackerState {
  const [phase, setPhase] = useState<CrackerPhase>('booting');
  const [target, setTarget] = useState<TargetView | null>(null);
  const [rsaRecords, setRsaRecords] = useState<RsaRecord[]>(
    () => loadRecords('rsa') as RsaRecord[],
  );
  const [ed25519Records, setEd25519Records] = useState<Ed25519Record[]>(
    () => loadRecords('ed25519') as Ed25519Record[],
  );
  const [ecdsaRecords, setEcdsaRecords] = useState<EcdsaRecord[]>(
    () => loadRecords('ecdsa') as EcdsaRecord[],
  );
  const [progress, setProgress] = useState<CrackProgress>(INITIAL_PROGRESS);
  const [error, setError] = useState<string | null>(null);
  const [runId, setRunId] = useState(0);

  const workerRef = useRef<Worker | null>(null);
  const nextBitsRef = useRef(START_BITS);

  const records: BrokenKey[] =
    algorithm === 'rsa'
      ? rsaRecords
      : algorithm === 'ed25519'
        ? ed25519Records
        : ecdsaRecords;
  const recordsRef = useRef<BrokenKey[]>(records);
  recordsRef.current = records;

  useEffect(() => {
    saveRecords('rsa', rsaRecords);
  }, [rsaRecords]);

  useEffect(() => {
    saveRecords('ed25519', ed25519Records);
  }, [ed25519Records]);

  useEffect(() => {
    saveRecords('ecdsa', ecdsaRecords);
  }, [ecdsaRecords]);

  const startKey = useCallback((bits: number) => {
    const worker = workerRef.current;
    if (!worker) return;

    nextBitsRef.current = bits;
    setPhase('cracking');
    setTarget(null);
    setProgress({ iterations: 0, method: 'Generating key', elapsedMs: 0 });
    worker.postMessage({ type: 'crack', bits } satisfies WorkerRequest);
  }, []);

  useEffect(() => {
    const worker =
      algorithm === 'rsa'
        ? new Worker(new URL('../workers/rsa.worker.ts', import.meta.url), {
            type: 'module',
          })
        : algorithm === 'ed25519'
          ? new Worker(
              new URL('../workers/ed25519.worker.ts', import.meta.url),
              { type: 'module' },
            )
          : new Worker(
              new URL('../workers/ecdsa.worker.ts', import.meta.url),
              { type: 'module' },
            );

    workerRef.current = worker;

    const startBits = highestBits(recordsRef.current) + 1;
    nextBitsRef.current = startBits;

    setPhase('booting');
    setTarget(null);
    setProgress(INITIAL_PROGRESS);
    setError(null);

    const handleMessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;

      if (message.type === 'target') {
        if (message.algorithm !== algorithm) return;

        if (message.algorithm === 'rsa') {
          setTarget({
            algorithm: 'rsa',
            bits: message.bits,
            n: message.n,
            e: message.e,
            startedAt: performance.now(),
            status: 'cracking',
          });
        } else if (message.algorithm === 'ed25519') {
          setTarget({
            algorithm: 'ed25519',
            bits: message.bits,
            publicKey: message.publicKey,
            startedAt: performance.now(),
            status: 'cracking',
          });
        } else {
          setTarget({
            algorithm: 'ecdsa',
            bits: message.bits,
            publicKey: message.publicKey,
            startedAt: performance.now(),
            status: 'cracking',
          });
        }

        setPhase('cracking');
        setProgress({ iterations: 0, method: 'Cracking', elapsedMs: 0 });
        return;
      }

      if (message.type === 'progress') {
        setProgress({
          iterations: message.iterations,
          method: message.method,
          elapsedMs: message.elapsedMs,
        });
        return;
      }

      if (message.type === 'broken') {
        if (message.algorithm !== algorithm) return;

        if (message.algorithm === 'rsa') {
          const record: RsaRecord = {
            algorithm: 'rsa',
            bits: message.bits,
            n: message.n,
            e: message.e,
            p: message.p,
            q: message.q,
            phi: message.phi,
            d: message.d,
            pBits: message.pBits,
            qBits: message.qBits,
            digits: message.n.length,
            durationMs: message.durationMs,
            iterations: message.iterations,
            method: message.method,
            completedAt: Date.now(),
          };

          setRsaRecords((previous) => [record, ...previous]);
          setTarget({
            algorithm: 'rsa',
            bits: record.bits,
            n: record.n,
            e: record.e,
            startedAt: performance.now(),
            status: 'broken',
            broken: record,
          });
        } else if (message.algorithm === 'ed25519') {
          const record: Ed25519Record = {
            algorithm: 'ed25519',
            bits: message.bits,
            publicKey: message.publicKey,
            scalar: message.scalar,
            durationMs: message.durationMs,
            iterations: message.iterations,
            method: message.method,
            completedAt: Date.now(),
          };

          setEd25519Records((previous) => [record, ...previous]);
          setTarget({
            algorithm: 'ed25519',
            bits: record.bits,
            publicKey: record.publicKey,
            startedAt: performance.now(),
            status: 'broken',
            broken: record,
          });
        } else {
          const record: EcdsaRecord = {
            algorithm: 'ecdsa',
            bits: message.bits,
            publicKey: message.publicKey,
            scalar: message.scalar,
            durationMs: message.durationMs,
            iterations: message.iterations,
            method: message.method,
            completedAt: Date.now(),
          };

          setEcdsaRecords((previous) => [record, ...previous]);
          setTarget({
            algorithm: 'ecdsa',
            bits: record.bits,
            publicKey: record.publicKey,
            startedAt: performance.now(),
            status: 'broken',
            broken: record,
          });
        }

        setProgress({
          iterations: message.iterations,
          method: message.method,
          elapsedMs: message.durationMs,
        });
        setPhase('broken');
        nextBitsRef.current = message.bits + 1;
        startKey(nextBitsRef.current);
        return;
      }

      if (message.type === 'error') {
        setError(message.message);
        setPhase('error');
        setProgress((previous) => ({ ...previous, method: 'Failed' }));
      }
    };

    worker.onmessage = handleMessage;
    worker.onerror = (event) => {
      setError(event.message || 'The cracker stopped unexpectedly');
      setPhase('error');
    };

    worker.postMessage({ type: 'crack', bits: startBits } satisfies WorkerRequest);

    return () => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();

      if (workerRef.current === worker) {
        workerRef.current = null;
      }
    };
  }, [algorithm, runId, startKey]);

  const restart = useCallback(() => {
    setRunId((value) => value + 1);
  }, []);

  const reset = useCallback(() => {
    clearRecords(algorithm);

    if (algorithm === 'rsa') setRsaRecords([]);
    else if (algorithm === 'ed25519') setEd25519Records([]);
    else setEcdsaRecords([]);

    restart();
  }, [algorithm, restart]);

  return {
    phase,
    target,
    records,
    progress,
    error,
    reset,
    restart,
  };
}
