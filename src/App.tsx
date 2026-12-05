import { useState } from 'react';
import { BreakLog } from './components/BreakLog';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LiveTarget } from './components/LiveTarget';
import { WorkChart } from './components/WorkChart';
import { useCracker } from './hooks/useCracker';
import { START_BITS, type AlgorithmId } from './lib/types';

export default function App() {
  const [algorithm, setAlgorithm] = useState<AlgorithmId>('rsa');
  const {
    phase,
    target,
    records,
    progress,
    error,
    reset,
    restart,
  } = useCracker(algorithm);

  const latestBits = records.reduce(
    (maximum, record) => Math.max(maximum, record.bits),
    START_BITS - 1,
  );
  const currentBits =
    target?.algorithm === algorithm ? target.bits : latestBits + 1;

  return (
    <div className="app" id="top">
      <div className="backdrop" aria-hidden="true">
        <span className="backdrop__glow backdrop__glow--one" />
        <span className="backdrop__glow backdrop__glow--two" />
        <span className="backdrop__grid" />
      </div>

      <Header
        algorithm={algorithm}
        onAlgorithmChange={setAlgorithm}
        onReset={reset}
      />

      <main>
        {error && (
          <div className="shell">
            <div className="error-banner" role="alert">
              <div>
                <strong>The cracker halted.</strong>
                <span>{error}</span>
              </div>
              <button type="button" onClick={restart}>
                Restart
              </button>
            </div>
          </div>
        )}

        <section className="section shell" id="target">
          <div className="live-grid">
            <LiveTarget
              algorithm={algorithm}
              target={target}
              phase={phase}
              progress={progress}
              currentBits={currentBits}
            />
            <WorkChart algorithm={algorithm} records={records} />
          </div>
        </section>

        <section className="section shell" id="log">
          <BreakLog algorithm={algorithm} records={records} />
        </section>
      </main>

      <Footer />
    </div>
  );
}
