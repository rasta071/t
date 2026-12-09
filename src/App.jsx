import React, { useEffect, useState } from 'react';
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
import GeminiAssistantPage from './pages/GeminiAssistantPage';
import ProfilePage from './pages/ProfilePage';
import UpdatesPage from './pages/UpdatesPage';
import { validateLicenseRemote } from './services/licenseClient';

export default function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [backupTick, setBackupTick] = useState(0);
  const refreshBackups = () => setBackupTick((value) => value + 1);

  useEffect(() => {
    if (!session?.valid || !session?.licenseKey) return undefined;

    let alive = true;
    let checking = false;

    const checkExpiry = () => {
      if (!session.expiresAt) return;
      const expiry = new Date(session.expiresAt).getTime();
      if (Number.isFinite(expiry) && expiry <= Date.now()) setSession(null);
    };

    const verifyWithServer = async () => {
      if (checking || !alive) return;
      checkExpiry();
      if (session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) return;

      checking = true;
      try {
        const result = await validateLicenseRemote(session.licenseKey);
        if (!alive) return;

        if (result?.valid === true) {
          setSession((current) => current?.licenseKey === session.licenseKey
            ? {
                ...current,
                ...result,
                licenseKey: session.licenseKey,
                expiresAt: result.expires_at || current.expiresAt,
                devicesUsed: result.active_devices ?? current.devicesUsed,
                deviceLimit: result.max_devices ?? current.deviceLimit,
              }
            : current);
        } else if (!['connection_error', 'server_error', 'unconfigured'].includes(result?.status)) {
          setSession((current) => current?.licenseKey === session.licenseKey ? null : current);
        }
      } catch {
        // Falhas temporárias de rede não encerram uma sessão válida.
      } finally {
        checking = false;
      }
    };

    const expiryTimer = window.setInterval(checkExpiry, 1000);
    const serverTimer = window.setInterval(verifyWithServer, 5 * 60 * 1000);

    return () => {
      alive = false;
      window.clearInterval(expiryTimer);
      window.clearInterval(serverTimer);
    };
  }, [session?.valid, session?.licenseKey, session?.expiresAt]);

  if (!session?.valid) {
    return <ActivationScreen onAuthenticated={setSession} />;
  }

  return (
    <div className="app-shell">
      <Sidebar activePage={page} onSelect={setPage} />
      <main className="main-content">
        <header className="workspace-topbar">
          <div className="workspace-topbar-brand">J4N FIX / SYSTEM PANEL</div>
          <div className="workspace-topbar-meta">
            <span>WINDOWS DESKTOP</span>
            <span className="workspace-topbar-separator" />
            <span className="workspace-version">v1.2.1</span>
          </div>
        </header>
        {page === 'dashboard' && <DashboardPage />}
        {page === 'performance' && <PerformancePage onActionComplete={refreshBackups} />}
        {page === 'mouse' && <MouseOptimizationPage onActionComplete={refreshBackups} />}
        {page === 'keyboard' && <KeyboardOptimizationPage onActionComplete={refreshBackups} />}
        {page === 'gaming' && <GamingPage onActionComplete={refreshBackups} />}
        {page === 'system' && <SystemToolsPage />}
        {page === 'customization' && <CustomizationPage />}
        {page === 'models3d' && <MouseModelsPage />}
        {page === 'backup' && <BackupRestorePage refreshSignal={backupTick} />}
        {page === 'profile' && <ProfilePage session={session} onSessionUpdate={setSession} />}
        {page === 'subscription' && <SubscriptionPage session={session} />}
        {page === 'updates' && <UpdatesPage />}
        {page === 'assistant' && <GeminiAssistantPage session={session} />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </div>
  );
}
