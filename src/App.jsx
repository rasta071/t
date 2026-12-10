import React, { useEffect, useState } from 'react';
import ActivationScreen from './components/ActivationScreen';
import Sidebar from './components/Sidebar';
import DashboardPage from './pages/DashboardPage';
import PerformancePage from './pages/PerformancePage';
import MouseOptimizationPage from './pages/MouseOptimizationPage';
import KeyboardOptimizationPage from './pages/KeyboardOptimizationPage';
import GamingPage from './pages/GamingPage';
import FiveMPage from './pages/FiveMPage';
import SystemToolsPage from './pages/SystemToolsPage';
import CustomizationPage from './pages/CustomizationPage';
import MouseModelsPage from './pages/MouseModelsPage';
import BackupRestorePage from './pages/BackupRestorePage';
import SubscriptionPage from './pages/SubscriptionPage';
import SettingsPage from './pages/SettingsPage';
import GeminiAssistantPage from './pages/GeminiAssistantPage';
import ProfilePage from './pages/ProfilePage';
import UpdatesPage from './pages/UpdatesPage';
import PvpPage from './pages/PvpPage';
import { validateLicenseRemote } from './services/licenseClient';
import { setCrosshairOverlayNative } from './services/tauriBridge';
import { createDefaultPvpProfile, toCrosshairOverlayConfig } from './config/pvpProfiles';
import { hasPlanAccess } from './config/planAccess';

export default function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [backupTick, setBackupTick] = useState(0);
  const refreshBackups = () => setBackupTick((value) => value + 1);
  const plan = session?.plan || 'basic';

  useEffect(() => {
    if (session?.valid) return;
    setCrosshairOverlayNative(false, toCrosshairOverlayConfig(createDefaultPvpProfile(), false)).catch(() => {});
  }, [session?.valid]);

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

  useEffect(() => {
    const requiredPlan = {
      performance: 'plus',
      system: 'ultimate',
      customization: 'ultimate',
      models3d: 'ultimate',
      backup: 'ultimate',
      assistant: 'ultimate',
    }[page] || 'basic';
    if (!hasPlanAccess(plan, requiredPlan)) setPage('dashboard');
  }, [page, plan]);

  if (!session?.valid) {
    return <ActivationScreen onAuthenticated={setSession} />;
  }

  return (
    <div className="app-shell">
      <Sidebar activePage={page} onSelect={setPage} plan={plan} />
      <main className="main-content">
        {page === 'dashboard' && <DashboardPage />}
        {page === 'performance' && hasPlanAccess(plan, 'plus') && <PerformancePage plan={plan} onActionComplete={refreshBackups} />}
        {page === 'mouse' && <MouseOptimizationPage plan={plan} onActionComplete={refreshBackups} />}
        {page === 'keyboard' && <KeyboardOptimizationPage plan={plan} onActionComplete={refreshBackups} />}
        {page === 'gaming' && <FiveMPage plan={plan} onActionComplete={refreshBackups} />}
        {page === 'game-mode' && <GamingPage />}
        {page === 'pvp' && <PvpPage plan={plan} />}
        {page === 'system' && hasPlanAccess(plan, 'ultimate') && <SystemToolsPage />}
        {page === 'customization' && hasPlanAccess(plan, 'ultimate') && <CustomizationPage />}
        {page === 'models3d' && hasPlanAccess(plan, 'ultimate') && <MouseModelsPage />}
        {page === 'backup' && hasPlanAccess(plan, 'ultimate') && <BackupRestorePage refreshSignal={backupTick} />}
        {page === 'profile' && <ProfilePage session={session} onSessionUpdate={setSession} />}
        {page === 'subscription' && <SubscriptionPage session={session} />}
        {page === 'updates' && <UpdatesPage />}
        {page === 'assistant' && hasPlanAccess(plan, 'ultimate') && <GeminiAssistantPage session={session} />}
        {page === 'settings' && <SettingsPage onNavigate={setPage} />}
      </main>
    </div>
  );
}
