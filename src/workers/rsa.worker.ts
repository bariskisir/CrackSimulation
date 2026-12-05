import { crackModulus } from '../algorithms/rsa/factor';
import { generateRsaKey } from '../algorithms/rsa/key';
import { bitLength } from '../lib/bigint';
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
    const key = generateRsaKey(request.bits);

    scope.postMessage({
      type: 'target',
      algorithm: 'rsa',
      bits: key.bits,
      n: key.n.toString(),
      e: key.e.toString(),
    });

    const startedAt = performance.now();
    let lastProgressAt = 0;

    const result = crackModulus(key.n, (progress) => {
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
    const [p, q] = result.p < result.q ? [result.p, result.q] : [result.q, result.p];

    const factorsMatch =
      (p === key.p && q === key.q) || (p === key.q && q === key.p);

    if (!factorsMatch) {
      throw new Error('Recovered factors do not match the generated key');
    }

    scope.postMessage({
      type: 'broken',
      algorithm: 'rsa',
      bits: key.bits,
      n: key.n.toString(),
      e: key.e.toString(),
      p: p.toString(),
      q: q.toString(),
      phi: key.phi.toString(),
      d: key.d.toString(),
      pBits: bitLength(p),
      qBits: bitLength(q),
      iterations: result.iterations,
      durationMs,
      method: result.method,
    });
  } catch (error) {
    scope.postMessage({
      type: 'error',
      bits: request.bits,
      message: error instanceof Error ? error.message : 'Unknown factorization error',
    });
  } finally {
    busy = false;
  }
};
