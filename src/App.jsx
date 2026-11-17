import { lazy, Suspense } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLayout from '@/components/AppLayout';
import LogoLoader from '@/components/LogoLoader';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Home from '@/pages/Home';
import Events from '@/pages/Events';
import EventDetail from '@/pages/EventDetail';
import MyCrew from '@/pages/MyCrew';
import CrewDetail from '@/pages/CrewDetail';
import Buddy from '@/pages/Buddy';
import Profile from '@/pages/Profile';
import SafetyCenter from '@/pages/SafetyCenter';
import Welcome from '@/pages/Welcome';

// Heavy routes load on demand: the map screens pull in Leaflet, and the admin
// dashboards pull in the chart library, so nobody downloads them to browse events.
const EventFloorPlan = lazy(() => import('@/pages/EventFloorPlan'));
const EventMap = lazy(() => import('@/pages/EventMap'));
const AdminModeration = lazy(() => import('@/pages/AdminModeration'));
const AdminVenues = lazy(() => import('@/pages/AdminVenues'));
const AdminEvents = lazy(() => import('@/pages/AdminEvents'));
const AdminAnalytics = lazy(() => import('@/pages/AdminAnalytics'));
import Terms from '@/pages/Terms';
import Privacy from '@/pages/Privacy';
// Add page imports here

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return <LogoLoader />;
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Suspense fallback={<LogoLoader />}>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/welcome" replace />} />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/events/:id/map" element={<EventFloorPlan />} />
          <Route path="/crew" element={<MyCrew />} />
          <Route path="/crew/:id" element={<CrewDetail />} />
          <Route path="/map" element={<EventMap />} />
          <Route path="/buddy" element={<Buddy />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/safety" element={<SafetyCenter />} />
          <Route path="/admin/moderation" element={<AdminModeration />} />
          <Route path="/admin/venues" element={<AdminVenues />} />
          <Route path="/admin/events" element={<AdminEvents />} />
          <Route path="/admin/analytics" element={<AdminAnalytics />} />
        </Route>
      </Route>
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App