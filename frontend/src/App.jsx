import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/layout/ProtectedRoute";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";

import StudentDashboard from "./pages/student/StudentDashboard";
import QuestionGeneratorPage from "./pages/student/QuestionGeneratorPage";
import PrepHubPage from "./pages/student/PrepHubPage";
import MockInterviewPage from "./pages/student/MockInterviewPage";
import ResumeAnalyzerPage from "./pages/student/ResumeAnalyzerPage";
import PerformancePage from "./pages/student/PerformancePage";
import HistoryPage from "./pages/student/HistoryPage";
import ProfilePage from "./pages/student/ProfilePage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";

function ProtectedPage({ children, requireAdmin = false }) {
  return (
    <ProtectedRoute requireAdmin={requireAdmin}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedPage>
                <StudentDashboard />
              </ProtectedPage>
            }
          />
          <Route
            path="/questions"
            element={
              <ProtectedPage>
                <QuestionGeneratorPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/prep-hub"
            element={
              <ProtectedPage>
                <PrepHubPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/mock-interview"
            element={
              <ProtectedPage>
                <MockInterviewPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/resume-analyzer"
            element={
              <ProtectedPage>
                <ResumeAnalyzerPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/performance"
            element={
              <ProtectedPage>
                <PerformancePage />
              </ProtectedPage>
            }
          />
          <Route
            path="/history"
            element={
              <ProtectedPage>
                <HistoryPage />
              </ProtectedPage>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedPage>
                <ProfilePage />
              </ProtectedPage>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedPage requireAdmin>
                <AdminDashboardPage />
              </ProtectedPage>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
