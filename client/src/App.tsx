import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RequireAdminAuth } from '@/components/auth/RequireAdminAuth';
import { RequireUserAuth } from '@/components/auth/RequireUserAuth';
import { PageShell } from '@/components/layout/PageShell';
import { AuthProvider } from '@/context/AuthContext';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { UserDashboardPage } from '@/pages/dashboard/UserDashboardPage';
import { AdmitCardsPage } from '@/pages/public/AdmitCardsPage';
import { AnswerKeysPage } from '@/pages/public/AnswerKeysPage';
import { CategoriesPage } from '@/pages/public/CategoriesPage';
import { ExamCalendarPage } from '@/pages/public/ExamCalendarPage';
import { HomePage } from '@/pages/public/HomePage';
import {
  AboutPage,
  ContactPage,
  DisclaimerPage,
  PrivacyPage,
  TermsPage,
} from '@/pages/public/InfoPages';
import { JobDetailsPage } from '@/pages/public/JobDetailsPage';
import { LatestJobsPage } from '@/pages/public/LatestJobsPage';
import { ResultsPage } from '@/pages/public/ResultsPage';
import { SectionPlaceholderPage } from '@/pages/public/SectionPlaceholderPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <PageShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs" element={<LatestJobsPage />} />
            <Route path="/jobs/:slug" element={<JobDetailsPage />} />
            <Route path="/admit-cards" element={<AdmitCardsPage />} />
            <Route path="/results" element={<ResultsPage />} />
            <Route path="/answer-keys" element={<AnswerKeysPage />} />
            <Route path="/exam-calendar" element={<ExamCalendarPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/dashboard"
              element={
                <RequireUserAuth>
                  <UserDashboardPage />
                </RequireUserAuth>
              }
            />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <RequireAdminAuth>
                  <AdminDashboardPage />
                </RequireAdminAuth>
              }
            />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/disclaimer" element={<DisclaimerPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route
              path="*"
              element={
                <SectionPlaceholderPage
                  title="Page Not Found"
                  phase="Navigation"
                  canonicalPath="/"
                  description="The requested page could not be found. Return to the homepage to browse active government recruitment notifications."
                />
              }
            />
          </Routes>
        </PageShell>
      </BrowserRouter>
    </AuthProvider>
  );
}
