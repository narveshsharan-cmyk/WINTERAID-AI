import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './hooks/useAppContext';
import { MainLayout } from './layouts/MainLayout';
import { OverviewPage } from './pages/OverviewPage';
import { AIIntelligencePage } from './pages/AIIntelligencePage';
import { RequestsPage } from './pages/RequestsPage';
import { InventoryPage } from './pages/InventoryPage';
import { DonationsPage } from './pages/DonationsPage';
import { VolunteersPage } from './pages/VolunteersPage';
import { DeliveriesPage } from './pages/DeliveriesPage';
import { MapPage } from './pages/MapPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/ai-intelligence" element={<AIIntelligencePage />} />
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/donations" element={<DonationsPage />} />
            <Route path="/volunteers" element={<VolunteersPage />} />
            <Route path="/deliveries" element={<DeliveriesPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
