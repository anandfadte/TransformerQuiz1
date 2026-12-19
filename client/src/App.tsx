import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { NeuralBackground } from './components/NeuralBackground';
import { TopNav } from './components/TopNav';
import { HostDashboardPage } from './pages/HostDashboardPage';
import { HostLoginPage } from './pages/HostLoginPage';
import { LandingPage } from './pages/LandingPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { PracticeModePage } from './pages/PracticeModePage';
import { ProjectorModePage } from './pages/ProjectorModePage';
import { StudentJoinPage } from './pages/StudentJoinPage';
import { StudentPlayPage } from './pages/StudentPlayPage';
import { useAppStore } from './store/useAppStore';
import { isStaticPagesMode } from './utils/staticMode';

function AppRouter({ children }: { children: ReactNode }) {
  if (isStaticPagesMode()) {
    return <HashRouter>{children}</HashRouter>;
  }
  return <BrowserRouter>{children}</BrowserRouter>;
}

export function App() {
  const reducedMotion = useAppStore((s) => s.reducedMotion);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', String(reducedMotion));
  }, [reducedMotion]);

  return (
    <AppRouter>
      <div className="min-h-screen flex flex-col">
        <NeuralBackground />
        <TopNav />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/join" element={<StudentJoinPage />} />
            <Route path="/play" element={<StudentPlayPage />} />
            <Route path="/practice" element={<PracticeModePage />} />
            <Route path="/playground" element={<PlaygroundPage />} />
            <Route path="/host/login" element={<HostLoginPage />} />
            <Route path="/host" element={<HostDashboardPage />} />
            <Route path="/host/projector/:sessionId" element={<ProjectorModePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AppRouter>
  );
}

export default App;
