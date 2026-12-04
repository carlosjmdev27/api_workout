import { lazy, Suspense, type JSX } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { NotFound } from './components/NotFound';
import { AuthProvider } from './features/auth/AuthProvider';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './features/auth/components/RouteGuards';
import { UserMenu } from './features/auth/components/UserMenu';
import { ForgotPasswordPage } from './features/auth/pages/ForgotPasswordPage';
import { LoginPage } from './features/auth/pages/LoginPage';
import { RegisterPage } from './features/auth/pages/RegisterPage';
import { ResetPasswordPage } from './features/auth/pages/ResetPasswordPage';
import { LoadingState } from './components/StatusViews';
import { SessionSummaryPage } from './features/history/pages/SessionSummaryPage';
import { ProfilePage } from './features/profile/pages/ProfilePage';
import { RoutineCreatePage } from './features/routines/pages/RoutineCreatePage';
import { RoutineDetailPage } from './features/routines/pages/RoutineDetailPage';
import { RoutineEditPage } from './features/routines/pages/RoutineEditPage';
import { RoutineListPage } from './features/routines/pages/RoutineListPage';
import { SecurityPage } from './features/security/pages/SecurityPage';
import { ActiveWorkoutBanner } from './features/workout/components/ActiveWorkoutBanner';
import { WorkoutPage } from './features/workout/pages/WorkoutPage';
import { ThemeToggle } from './theme/ThemeToggle';

// Recharts lives only in the history and progress views: load them on demand so the main bundle stays small.
const HistoryPage = lazy(() => import('./features/history/pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));
// Only admins ever open it: keep it out of the main bundle.
const AdminPage = lazy(() => import('./features/admin/pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const ProgressPage = lazy(() => import('./features/progress/pages/ProgressPage').then((m) => ({ default: m.ProgressPage })));

/** Top bar, right side: theme switch next to the user menu. */
function HeaderActions(): JSX.Element {
  return (
    <div className="flex items-center gap-1">
      <ThemeToggle />
      <UserMenu />
    </div>
  );
}

function App(): JSX.Element {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
          </Route>
          {/* No guard: the emailed link must work even on a device with an open session. */}
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout banner={<ActiveWorkoutBanner />} actions={<HeaderActions />} />}>
              <Route index element={<RoutineListPage />} />
              <Route path="routines/new" element={<RoutineCreatePage />} />
              <Route path="routines/:routineId" element={<RoutineDetailPage />} />
              <Route path="routines/:routineId/edit" element={<RoutineEditPage />} />
              <Route path="workout/active/:dayId" element={<WorkoutPage />} />
              <Route
                path="days/:dayId/history"
                element={<Suspense fallback={<LoadingState label="Cargando historial…" />}><HistoryPage /></Suspense>}
              />
              <Route path="sessions/:sessionId" element={<SessionSummaryPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route
                path="progress"
                element={<Suspense fallback={<LoadingState label="Cargando tu progreso…" />}><ProgressPage /></Suspense>}
              />
              <Route path="security" element={<SecurityPage />} />
              <Route element={<AdminRoute />}>
                <Route
                  path="admin"
                  element={<Suspense fallback={<LoadingState label="Cargando el panel…" />}><AdminPage /></Suspense>}
                />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
