import { ALGORITHMS, ALGORITHM_META, keyLabel } from '../lib/algorithms';
import { START_BITS, type AlgorithmId } from '../lib/types';
import { BrandIcon, ResetIcon } from './Icons';

interface HeaderProps {
  algorithm: AlgorithmId;
  onAlgorithmChange: (algorithm: AlgorithmId) => void;
  onReset: () => void;
}

export function Header({
  algorithm,
  onAlgorithmChange,
  onReset,
}: HeaderProps) {
  const meta = ALGORITHM_META[algorithm];

  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <a className="brand" href="#top" aria-label="Crack Simulation home">
          <span className="brand__mark">
            <BrandIcon />
          </span>
          <span className="brand__text">
            <span className="brand__name">CRACK SIMULATION</span>
          </span>
        </a>

        <nav className="algorithm-switch" role="tablist" aria-label="Algorithm">
          {ALGORITHMS.map((item) => {
            const active = item.id === algorithm;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={active ? 'is-active' : undefined}
                onClick={() => onAlgorithmChange(item.id)}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="header-reset"
          onClick={onReset}
          aria-label={`Reset ${meta.tabLabel} history`}
          title={`Clear ${meta.title} history and restart from ${keyLabel(
            algorithm,
            START_BITS,
          )}`}
        >
          <ResetIcon />
          <span>Reset</span>
        </button>
      </div>
    </header>
  );
}
