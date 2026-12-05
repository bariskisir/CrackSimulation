import type {
  AlgorithmId,
  CrackProgress,
  CrackerPhase,
  TargetView,
} from '../lib/types';
import { EcdsaTarget } from './EcdsaTarget';
import { Ed25519Target } from './Ed25519Target';
import { RsaTarget } from './RsaTarget';

interface LiveTargetProps {
  algorithm: AlgorithmId;
  target: TargetView | null;
  phase: CrackerPhase;
  progress: CrackProgress;
  currentBits: number;
}

export function LiveTarget({
  algorithm,
  target,
  phase,
  progress,
  currentBits,
}: LiveTargetProps) {
  if (algorithm === 'rsa') {
    return (
      <RsaTarget
        target={target?.algorithm === 'rsa' ? target : null}
        phase={phase}
        progress={progress}
        currentBits={currentBits}
      />
    );
  }

  if (algorithm === 'ed25519') {
    return (
      <Ed25519Target
        target={target?.algorithm === 'ed25519' ? target : null}
        phase={phase}
        progress={progress}
        currentBits={currentBits}
      />
    );
  }

  return (
    <EcdsaTarget
      target={target?.algorithm === 'ecdsa' ? target : null}
      phase={phase}
      progress={progress}
      currentBits={currentBits}
    />
  );
}
