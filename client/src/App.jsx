import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Loading, ErrorMessage } from './components/Common';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
// Route-level code splitting: each page's code is downloaded the first time it is visited.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tickets = lazy(() => import('./pages/Tickets'));
const NewTicket = lazy(() => import('./pages/NewTicket'));
const TicketDetail = lazy(() => import('./pages/TicketDetail'));

function AppRoutes() {
  const { user, loading, sessionError, logout } = useAuth();
  if (loading) return <Loading label="Restoring session…" />;
  if (sessionError && !user)
    return (
      <div className="session-error">
        <ErrorMessage message={sessionError} retry={() => window.location.reload()} />
        <button className="button secondary" onClick={logout}>
          Sign out
        </button>
      </div>
    );
  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <AuthPage key="login" />}
      />
      <Route
        path="/register"
        element={user ? <Navigate to="/" replace /> : <AuthPage key="register" mode="register" />}
      />
      {user ? (
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="/tickets" element={<Tickets />} />
          <Route path="/tickets/new" element={<NewTicket />} />
          <Route path="/tickets/:id" element={<TicketDetail />} />
          <Route
            path="*"
            element={
              <div className="empty">
                <h2>Page not found</h2>
                <Link to="/">Return to dashboard</Link>
              </div>
            }
          />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/login" replace />} />
      )}
    </Routes>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
