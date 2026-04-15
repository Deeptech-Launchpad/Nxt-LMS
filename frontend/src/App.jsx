import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { PageLoader } from './components/SkeletonLoader';

// ---- Auth ----
import Login from './pages/auth/Login';

// ---- HR ----
import HRDashboard      from './pages/hr/Dashboard';
import UserManagement   from './pages/hr/UserManagement';
import Reports          from './pages/hr/Reports';
import SupportQueue     from './pages/hr/SupportQueue';

// ---- SME ----
import SMEDashboard   from './pages/sme/Dashboard';
import CourseLibrary  from './pages/sme/CourseLibrary';
import CourseBuilder  from './pages/sme/CourseBuilder';
import BatchList      from './pages/sme/BatchList';
import BatchCreation  from './pages/sme/BatchCreation';
import BatchDetail    from './pages/sme/BatchDetail';
import BatchEdit      from './pages/sme/BatchEdit';
import SmeReviewQueue      from './pages/sme/SmeReviewQueue';
import SmeReviewAssessment from './pages/sme/SmeReviewAssessment';

// ---- Trainer ----
import TrainerDashboard  from './pages/trainer/Dashboard';
import ReviewAssessment  from './pages/trainer/ReviewAssessment';
import ReviewQueue       from './pages/trainer/ReviewQueue';

// ---- User ----
import UserDashboard  from './pages/user/Dashboard';
import CourseViewer   from './pages/user/CourseViewer';
import AssessmentQuiz from './pages/user/AssessmentQuiz';
import Certificates   from './pages/user/Certificates';
import UserProfile    from './pages/user/UserProfile';

const AppContent = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* All protected routes share Layout */}
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>

        {/* Root redirect by role */}
        <Route path="/" element={<Navigate to={`/${user?.role || 'user'}/dashboard`} replace />} />

        {/* ── HR ── */}
        <Route path="/hr/dashboard" element={<ProtectedRoute allowedRoles={['hr']}><HRDashboard /></ProtectedRoute>} />
        <Route path="/hr/users"     element={<ProtectedRoute allowedRoles={['hr']}><UserManagement /></ProtectedRoute>} />
        <Route path="/hr/reports"   element={<ProtectedRoute allowedRoles={['hr']}><Reports /></ProtectedRoute>} />
        <Route path="/hr/support"   element={<ProtectedRoute allowedRoles={['hr']}><SupportQueue /></ProtectedRoute>} />

        {/* ── SME ── */}
        <Route path="/sme/dashboard"        element={<ProtectedRoute allowedRoles={['sme']}><SMEDashboard /></ProtectedRoute>} />
        <Route path="/sme/courses"          element={<ProtectedRoute allowedRoles={['sme']}><CourseLibrary /></ProtectedRoute>} />
        <Route path="/sme/courses/:courseId/build" element={<ProtectedRoute allowedRoles={['sme']}><CourseBuilder /></ProtectedRoute>} />
        <Route path="/sme/batches"          element={<ProtectedRoute allowedRoles={['sme']}><BatchList /></ProtectedRoute>} />
        <Route path="/sme/batches/create"   element={<ProtectedRoute allowedRoles={['sme']}><BatchCreation /></ProtectedRoute>} />
        <Route path="/sme/batches/:id"      element={<ProtectedRoute allowedRoles={['sme']}><BatchDetail /></ProtectedRoute>} />
        <Route path="/sme/batches/:id/edit" element={<ProtectedRoute allowedRoles={['sme']}><BatchEdit /></ProtectedRoute>} />
        <Route path="/sme/review-queue"     element={<ProtectedRoute allowedRoles={['sme']}><SmeReviewQueue /></ProtectedRoute>} />
        <Route path="/sme/review/:id"       element={<ProtectedRoute allowedRoles={['sme']}><SmeReviewAssessment /></ProtectedRoute>} />

        {/* ── Trainer ── */}
        <Route path="/trainer/dashboard"    element={<ProtectedRoute allowedRoles={['trainer']}><TrainerDashboard /></ProtectedRoute>} />
        <Route path="/trainer/assessments"  element={<ProtectedRoute allowedRoles={['trainer']}><ReviewQueue /></ProtectedRoute>} />
        <Route path="/trainer/review/:id"   element={<ProtectedRoute allowedRoles={['trainer']}><ReviewAssessment /></ProtectedRoute>} />

        {/* ── User ── */}
        <Route path="/user/dashboard"    element={<ProtectedRoute allowedRoles={['user']}><UserDashboard /></ProtectedRoute>} />
        <Route path="/user/course/:courseId"   element={<ProtectedRoute allowedRoles={['user', 'sme', 'hr', 'trainer']}><CourseViewer /></ProtectedRoute>} />
        <Route path="/user/assessment/:id" element={<ProtectedRoute allowedRoles={['user', 'sme', 'hr', 'trainer']}><AssessmentQuiz /></ProtectedRoute>} />
        <Route path="/user/certificates" element={<ProtectedRoute allowedRoles={['user']}><Certificates /></ProtectedRoute>} />
        <Route path="/user/profile"      element={<ProtectedRoute allowedRoles={['user']}><UserProfile /></ProtectedRoute>} />

      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};

const App = () => (
  <AuthProvider>
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  </AuthProvider>
);

export default App;
