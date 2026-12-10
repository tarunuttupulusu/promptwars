import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { BoardPage } from './pages/BoardPage';
import { ReportWizardPage } from './pages/ReportWizardPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { MyReportsPage } from './pages/MyReportsPage';
import { MatchWorkspacePage } from './pages/MatchWorkspacePage';
import { MyClaimsPage } from './pages/MyClaimsPage';
import { InboxPage } from './pages/InboxPage';
import { StaffDeskPage } from './pages/StaffDeskPage';
import { AdminPage } from './pages/AdminPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/board" element={<BoardPage />} />
      <Route path="/report/new" element={<ReportWizardPage />} />
      <Route path="/listings/:id" element={<ListingDetailPage />} />
      <Route path="/reports" element={<MyReportsPage />} />
      <Route path="/matches/:reportId" element={<MatchWorkspacePage />} />
      <Route path="/claims" element={<MyClaimsPage />} />
      <Route path="/inbox" element={<InboxPage />} />
      <Route path="/staff" element={<StaffDeskPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
