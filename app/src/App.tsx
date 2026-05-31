import { useCallback, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { useKonami } from './hooks/useKonami';
import { useRoute } from './hooks/useRoute';
import type { AnalysisMode } from './lib/analyzeClient';
import { Analyzer } from './pages/Analyzer';
import { Landing } from './pages/Landing';
import './App.css';

const DEPLOY_URL = 'https://github.com/elastic/workflows';

function App() {
  const { route, navigate } = useRoute();
  const [mode, setMode] = useState<AnalysisMode>('demo');
  const retro = useKonami();

  const onDeploy = useCallback(() => {
    window.open(DEPLOY_URL, '_blank', 'noopener,noreferrer');
  }, []);

  return (
    <div className={`app ${retro ? 'app--retro' : ''}`}>
      <Header
        mode={mode}
        onModeChange={setMode}
        onNavigate={navigate}
        activeRoute={route}
      />
      <main className="app-main">
        {route === 'landing' ? (
          <Landing onTryAnalyzer={() => navigate('analyzer')} onDeploy={onDeploy} />
        ) : (
          <Analyzer mode={mode} onDeploy={onDeploy} />
        )}
      </main>
      <Footer />
    </div>
  );
}

export default App;
