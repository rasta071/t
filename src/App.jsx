import React, { useState } from 'react';
import ActivationScreen from './components/ActivationScreen';
import Sidebar from './components/Sidebar';
import DashboardPage from './pages/DashboardPage';
import PerformancePage from './pages/PerformancePage';
import MouseOptimizationPage from './pages/MouseOptimizationPage';
import KeyboardOptimizationPage from './pages/KeyboardOptimizationPage';
import GamingPage from './pages/GamingPage';
import SystemToolsPage from './pages/SystemToolsPage';
import CustomizationPage from './pages/CustomizationPage';
import MouseModelsPage from './pages/MouseModelsPage';
import BackupRestorePage from './pages/BackupRestorePage';
import SubscriptionPage from './pages/SubscriptionPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [backupTick, setBackupTick] = useState(0);

  if (!session?.valid) {
    return <ActivationScreen onAuthenticated={(authData) => setSession(authData)} />;
  }

  return (
    <div className="app-shell">
      <Sidebar activePage={page} onSelect={setPage} />
      <main className="main-content">
        {page === 'dashboard' && <DashboardPage />}
        {page === 'performance' && (
          <PerformancePage onActionComplete={() => setBackupTick((n) => n + 1)} />
        )}
        {page === 'mouse' && <MouseOptimizationPage />}
        {page === 'keyboard' && <KeyboardOptimizationPage />}
        {page === 'gaming' && <GamingPage />}
        {page === 'system' && <SystemToolsPage />}
        {page === 'customization' && <CustomizationPage />}
        {page === 'models3d' && <MouseModelsPage />}
        {page === 'backup' && <BackupRestorePage refreshSignal={backupTick} />}
        {page === 'subscription' && <SubscriptionPage session={session} />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </div>
  );
}
