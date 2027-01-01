import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@mtdd/ui';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { MainLayout } from './components/MainLayout';
import { LoginPage } from './pages/LoginPage';
import { ChatPage } from './pages/ChatPage';
import { ReviewPage } from './pages/ReviewPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LawSearchPage } from './pages/LawSearchPage';
import { LawDetailPage } from './pages/LawDetailPage';
import { SettingsPage } from './pages/SettingsPage';
import { SharedReviewPage } from './pages/SharedReviewPage';
import { TokenUsagePage } from './pages/TokenUsagePage';
import { isAdminSubdomain } from './utils/subdomain';

export function App() {
  const adminMode = isAdminSubdomain();

  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          {adminMode ? (
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <AdminDashboardPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <AdminDashboardPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tra-cuu-van-ban"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <LawSearchPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tra-cuu-van-ban/:id"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <LawDetailPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/token-usage"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <TokenUsagePage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cai-dat"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <SettingsPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          ) : (
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/shared/:shareId" element={<SharedReviewPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <ChatPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/phan-tich-hop-dong"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <ReviewPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route path="/review" element={<Navigate to="/phan-tich-hop-dong" replace />} />
              <Route
                path="/tra-cuu-van-ban"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <LawSearchPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tra-cuu-van-ban/:id"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <LawDetailPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route path="/laws" element={<Navigate to="/tra-cuu-van-ban" replace />} />
              <Route
                path="/token-usage"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <MainLayout>
                      <TokenUsagePage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cai-dat"
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <SettingsPage />
                    </MainLayout>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
