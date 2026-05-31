import type { AnalysisMode } from '../lib/analyzeClient';
import { ModeToggle } from './ModeToggle';

interface HeaderProps {
  mode: AnalysisMode;
  onModeChange: (mode: AnalysisMode) => void;
  onNavigate: (route: 'landing' | 'analyzer') => void;
  activeRoute: 'landing' | 'analyzer';
}

export function Header({ mode, onModeChange, onNavigate, activeRoute }: HeaderProps) {
  return (
    <header className="site-header">
      <button type="button" className="logo" onClick={() => onNavigate('landing')}>
        <span className="logo__name">Cyphr</span>
        <span className="logo__tag">decipher</span>
      </button>
      <nav className="site-nav">
        <button
          type="button"
          className={activeRoute === 'landing' ? 'nav-link is-active' : 'nav-link'}
          onClick={() => onNavigate('landing')}
        >
          home
        </button>
        <button
          type="button"
          className={activeRoute === 'analyzer' ? 'nav-link is-active' : 'nav-link'}
          onClick={() => onNavigate('analyzer')}
        >
          analyzer
        </button>
      </nav>
      <ModeToggle mode={mode} onChange={onModeChange} />
    </header>
  );
}
