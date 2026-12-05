import { crackWeakScalar } from '../algorithms/ecdsa/crack';
import {
  BASE_POINT,
  generateWeakKey,
  pointEquals,
  scalarMultiplyAffine,
} from '../algorithms/ecdsa/curve';
import type { WorkerRequest, WorkerResponse } from '../lib/types';

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse): void;
}

const scope = self as unknown as WorkerScope;
const PROGRESS_THROTTLE_MS = 120;

let busy = false;

scope.onmessage = (event) => {
  const request = event.data;
  if (request.type !== 'crack' || busy) return;

  busy = true;

  try {
    const key = generateWeakKey(request.bits);

    scope.postMessage({
      type: 'target',
      algorithm: 'ecdsa',
      bits: key.bits,
      publicKey: key.publicKey,
    });

    const startedAt = performance.now();
    let lastProgressAt = 0;

    const result = crackWeakScalar(key.point, key.bits, (progress) => {
      const now = performance.now();
      if (now - lastProgressAt < PROGRESS_THROTTLE_MS) return;
      lastProgressAt = now;

      scope.postMessage({
        type: 'progress',
        iterations: progress.iterations,
        method: progress.method,
        elapsedMs: now - startedAt,
      });
    });

    const durationMs = performance.now() - startedAt;

    if (result.scalar !== key.scalar) {
      throw new Error('Recovered scalar does not match the generated key');
    }

    const check = scalarMultiplyAffine(BASE_POINT, result.scalar);
    if (!pointEquals(check, key.point)) {
      throw new Error('Recovered scalar does not reproduce the public key');
    }

    scope.postMessage({
      type: 'broken',
      algorithm: 'ecdsa',
      bits: key.bits,
      publicKey: key.publicKey,
      scalar: result.scalar.toString(),
      iterations: result.iterations,
      durationMs,
      method: result.method,
    });
  } catch (error) {
    scope.postMessage({
      type: 'error',
      bits: request.bits,
      message:
        error instanceof Error ? error.message : 'Unknown discrete-log error',
    });
  } finally {
    busy = false;
  }
};
