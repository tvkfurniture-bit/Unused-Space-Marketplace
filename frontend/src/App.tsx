import React from 'react';
import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { SpacesBrowsePage } from './pages/SpacesBrowsePage';
import { SpaceDetailPage } from './pages/SpaceDetailPage';
import {
  AboutPage,
  HowItWorksPage,
  ListSpacePage,
  PricingPage,
  PrivacyPage,
  SupportPage,
  TermsPage
} from './pages/PublicInfoPages';
import { AdminLoginPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return (
      <div className="container page-section">
        <div className="skeleton" style={{ height: 220 }} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const RequireAdmin: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, authLoading, isAdminOrOps } = useAuth();
  if (authLoading) {
    return (
      <div className="container page-section">
        <div className="skeleton" style={{ height: 220 }} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }
  if (!isAdminOrOps) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

const NotFoundPage: React.FC = () => (
  <div className="container page-section" style={{ textAlign: 'center' }}>
    <h1>Page Not Found</h1>
    <p className="text-muted">The page you requested does not exist.</p>
    <Link to="/" className="btn btn-primary">
      Return to Homepage
    </Link>
  </div>
);

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/spaces" element={<SpacesBrowsePage />} />
            <Route path="/spaces/:spaceId" element={<SpaceDetailPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/list-space" element={<ListSpacePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />

            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <UserDashboardPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminDashboardPage />
                </RequireAdmin>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </HashRouter>
    </AuthProvider>
  );
};

export default App;
