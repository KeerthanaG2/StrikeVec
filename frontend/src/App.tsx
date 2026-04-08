import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Landing from './pages/Landing';
import AuthPage from './pages/AuthPage';
import CoachDashboard from './pages/CoachDashboard';
import PlayerDashboard from './pages/PlayerDashboard';

const Spinner: React.FC = () => (
  <div style={{
    minHeight: '100vh',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: '#050505',
  }}>
    <div style={{
      width: 28, height: 28, borderRadius: '50%',
      border: '2px solid rgba(0,200,212,0.15)',
      borderTop: '2px solid #00C8D4',
      animation: 'spin 0.7s linear infinite',
    }}/>
  </div>
);

const Guard: React.FC<{ el: React.ReactNode; roles?: string[] }> = ({ el, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user)   return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{el}</>;
};

const App: React.FC = () => (
  /* ThemeProvider must wrap everything so Nav and all pages can read theme */
  <ThemeProvider>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/"       element={<Landing />} />
          <Route path="/auth"   element={<AuthPage />} />
          <Route path="/coach"  element={<Guard el={<CoachDashboard />}  roles={['coach', 'admin']} />} />
          <Route path="/player" element={<Guard el={<PlayerDashboard />} roles={['player', 'admin']} />} />
          <Route path="*"       element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </ThemeProvider>
);

export default App;
