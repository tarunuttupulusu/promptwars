import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';

const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const BoardPage = lazy(() => import('./pages/BoardPage').then((m) => ({ default: m.BoardPage })));
const ReportWizardPage = lazy(() =>
  import('./pages/ReportWizardPage').then((m) => ({ default: m.ReportWizardPage })),
);
const ListingDetailPage = lazy(() =>
  import('./pages/ListingDetailPage').then((m) => ({ default: m.ListingDetailPage })),
);
const MyReportsPage = lazy(() =>
  import('./pages/MyReportsPage').then((m) => ({ default: m.MyReportsPage })),
);
const MatchWorkspacePage = lazy(() =>
  import('./pages/MatchWorkspacePage').then((m) => ({ default: m.MatchWorkspacePage })),
);
const MyClaimsPage = lazy(() =>
  import('./pages/MyClaimsPage').then((m) => ({ default: m.MyClaimsPage })),
);
const InboxPage = lazy(() => import('./pages/InboxPage').then((m) => ({ default: m.InboxPage })));
const StaffDeskPage = lazy(() =>
  import('./pages/StaffDeskPage').then((m) => ({ default: m.StaffDeskPage })),
);
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-sky-hero flex min-h-screen items-center justify-center px-4 text-sm font-semibold text-[#1E3A5F]"
    >
      Loading workspace…
    </div>
  );
}

function OAuthCallbackBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname !== '/') return;
    const search = new URLSearchParams(location.search);
    const hash = new URLSearchParams(
      location.hash.startsWith('#') ? location.hash.slice(1) : location.hash,
    );
    const isOAuthReturn =
      search.has('code') ||
      search.has('error') ||
      search.has('error_description') ||
      hash.has('access_token') ||
      hash.has('error') ||
      hash.has('error_description');
    if (isOAuthReturn) {
      navigate(`/auth${location.search}${location.hash}`, { replace: true });
    }
  }, [location, navigate]);

  return null;
}

export function AppRoutes() {
  return (
    <>
      <OAuthCallbackBridge />
      <Suspense fallback={<RouteFallback />}>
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
      </Suspense>
    </>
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
