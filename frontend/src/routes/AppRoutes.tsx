import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import ProtectedRoute from '../components/ProtectedRoute';
import ToastProvider from '../components/ToastProvider';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import MainLayout from '../layouts/MainLayout';

import LandingPage from '../pages/LandingPage';

import CitizenHomePage from '../pages/citizen/HomePage';
import ReportWastePage from '../pages/citizen/ReportWastePage';
import ReportHistoryPage from '../pages/citizen/ReportHistoryPage';
import CitizenLoginPage from '../pages/citizen/LoginPage';
import CitizenRegisterPage from '../pages/citizen/RegisterPage';

import CleanerLoginPage from '../pages/cleaner/LoginPage';
import CleanerDashboardPage from '../pages/cleaner/DashboardPage';
import CleanerReportDetailPage from '../pages/cleaner/ReportDetailPage';

import AdminLoginPage from '../pages/admin/LoginPage';
import AdminDashboardPage from '../pages/admin/DashboardPage';
import AdminAnalyticsPage from '../pages/admin/AnalyticsPage';
import AdminReportsPage from '../pages/admin/ReportsPage';
import AdminUsersPage from '../pages/admin/UsersPage';

export default function AppRoutes() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ToastProvider />

          <Routes>

            {/* PUBLIC LANDING */}
            <Route path="/" element={<LandingPage />} />

            {/* PUBLIC LOGIN / REGISTER */}
            <Route path="/login" element={<CitizenLoginPage />} />
            <Route path="/register" element={<CitizenRegisterPage />} />
            <Route path="/cleaner/login" element={<CleanerLoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* CITIZEN */}
            <Route element={<ProtectedRoute allowedRoles={['citizen']} />}>
              <Route element={<MainLayout />}>
                <Route path="/citizen/home" element={<CitizenHomePage />} />
                <Route path="/report" element={<ReportWastePage />} />
                <Route path="/history" element={<ReportHistoryPage />} />
              </Route>
            </Route>

            {/* CLEANER */}
            <Route element={<ProtectedRoute allowedRoles={['cleaner']} />}>
              <Route element={<MainLayout />}>
                <Route
                  path="/cleaner/dashboard"
                  element={<CleanerDashboardPage />}
                />
                <Route
                  path="/cleaner/reports/:id"
                  element={<CleanerReportDetailPage />}
                />
              </Route>
            </Route>

            {/* ADMIN */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route element={<MainLayout />}>
                <Route
                  path="/admin/dashboard"
                  element={<AdminDashboardPage />}
                />
                <Route
                  path="/admin/analytics"
                  element={<AdminAnalyticsPage />}
                />
                <Route
                  path="/admin/reports"
                  element={<AdminReportsPage />}
                />
                <Route
                  path="/admin/users"
                  element={<AdminUsersPage />}
                />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />

          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}