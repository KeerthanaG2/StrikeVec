import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

/* ── Hardcoded accent colours (never CSS vars in JS style objects) ── */
const CYAN   = '#00C8D4';
const ORANGE = '#FF6B2B';
const RED    = '#FF3D57';

/* ── Theme toggle button ────────────────────────────────────────────
   Uses CSS classes from index.css so colour transitions are handled
   by the cascade, not inline styles.
──────────────────────────────────────────────────────────────────── */
const ThemeToggle: React.FC = () => {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      className="theme-toggle"
      onClick={toggle}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="theme-toggle__thumb">
        {isDark ? '☽' : '☀'}
      </span>
    </button>
  );
};

/* ── Nav ─────────────────────────────────────────────────────────── */
const Nav: React.FC<{ minimal?: boolean }> = ({ minimal }) => {
  const { user, logout } = useAuth();
  const { theme }        = useTheme();
  const [open, setOpen]  = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();

  /* Close dropdown on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const go = (path: string) => { nav(path); setOpen(false); };

  const handleLogout = async () => {
    try { await logout(); } catch {}
    nav('/');
    setOpen(false);
  };

  /* Nav background changes per theme */
  const navBg    = theme === 'dark' ? 'rgba(5,5,5,0.90)'         : 'rgba(240,242,245,0.92)';
  const navBorder= theme === 'dark' ? 'rgba(255,255,255,0.055)'  : 'rgba(0,0,0,0.08)';
  const dropBg   = theme === 'dark' ? 'rgba(10,10,10,0.97)'      : 'rgba(255,255,255,0.97)';
  const dropBorder=theme === 'dark' ? 'rgba(255,255,255,0.10)'   : 'rgba(0,0,0,0.12)';
  const text1    = theme === 'dark' ? '#f2f2f2'                  : '#0d0d0d';
  const text2    = theme === 'dark' ? '#7a7a7a'                  : '#5a5a5a';
  const text3    = theme === 'dark' ? '#3a3a3a'                  : '#9a9a9a';
  const barColor = theme === 'dark' ? '#7a7a7a'                  : '#5a5a5a';

  const roleColor =
    user?.role === 'coach' ? ORANGE :
    user?.role === 'admin' ? RED    : CYAN;

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 200,
      height: 72,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 33px',
      background: navBg,
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      borderBottom: `1px solid ${navBorder}`,
    }}>

      {/* Logo */}
      <div
        onClick={() => nav('/')}
        style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
          <polygon points="11,1 21,6 21,16 11,21 1,16 1,6" fill="none" stroke={CYAN} strokeWidth="1.5"/>
          <circle cx="11" cy="11" r="3" fill={CYAN}/>
          <line x1="11" y1="4"    x2="11" y2="8"    stroke={CYAN} strokeWidth="1" opacity="0.5"/>
          <line x1="11" y1="14"   x2="11" y2="18"   stroke={CYAN} strokeWidth="1" opacity="0.5"/>
          <line x1="4"  y1="7.5"  x2="8"  y2="9.5"  stroke={CYAN} strokeWidth="1" opacity="0.5"/>
          <line x1="14" y1="12.5" x2="18" y2="14.5" stroke={CYAN} strokeWidth="1" opacity="0.5"/>
        </svg>
        <span style={{
          fontFamily: 'Bebas Neue, sans-serif',
          fontSize: 27, letterSpacing: '0.08em', color: text1,
        }}>
          STRIKEVEC
        </span>
      </div>

      {/* Right cluster: role badge + theme toggle + hamburger */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>

        {/* Role badge (not on minimal nav) */}
        {!minimal && user && (
          <span style={{
            fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
            color: roleColor,
            padding: '3px 10px',
            border: `1px solid ${roleColor}44`,
            background: `${roleColor}11`,
            borderRadius: 4,
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>
            {user.role}
          </span>
        )}

        {/* ── Theme toggle ── */}
        <ThemeToggle />

        {/* ── Hamburger menu ── */}
        <div ref={ref} style={{ position: 'relative' }}>
          <button
            onClick={() => setOpen(o => !o)}
            style={{
              width: 36, height: 36, borderRadius: 6,
              border: `1px solid ${navBorder}`,
              background: open ? `${CYAN}14` : 'transparent',
              cursor: 'pointer',
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 4,
            }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = dropBorder)}
            onMouseLeave={e => (e.currentTarget.style.borderColor = navBorder)}
          >
            {[0, 1, 2].map(i => (
              <span key={i} style={{
                display: 'block', height: 1.5, borderRadius: 1,
                background: open ? CYAN : barColor,
                width: i === 1 ? (open ? 16 : 12) : 16,
                transform: open
                  ? i === 0 ? 'rotate(45deg) translate(4px,4px)'
                  : i === 2 ? 'rotate(-45deg) translate(4px,-4px)'
                  : 'scaleX(0)'
                  : 'none',
                opacity: open && i === 1 ? 0 : 1,
                transition: 'all 0.25s',
              }}/>
            ))}
          </button>

          {/* Dropdown */}
          {open && (
            <div className="fade-in" style={{
              position: 'absolute', top: 65, right: 0,
              width: 230,
              background: dropBg,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: `1px solid ${dropBorder}`,
              borderRadius: 12,
              overflow: 'hidden',
              boxShadow: theme === 'dark'
                ? '0 24px 60px rgba(0,0,0,0.9)'
                : '0 16px 48px rgba(0,0,0,0.15)',
            }}>
              {user && (
                <div style={{ padding: '12px 14px', borderBottom: `1px solid ${navBorder}` }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: text1, marginBottom: 2 }}>
                    {user.full_name || user.email}
                  </div>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: text3 }}>
                    {user.email}
                  </div>
                </div>
              )}

              {user?.role === 'coach'  && <MItem icon="⚡" label="Command Center"  onClick={() => go('/coach')}  theme={theme}/>}
              {user?.role === 'player' && <MItem icon="📡" label="Performance Hub" onClick={() => go('/player')} theme={theme}/>}
              {!user && <MItem icon="→" label="Sign In" onClick={() => go('/auth')} theme={theme}/>}

              {user && (
                <>
                  <div style={{ height: 1, background: navBorder, margin: '4px 0' }}/>
                  <MItem icon="↗" label="Sign Out" onClick={handleLogout} danger theme={theme}/>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

/* ── Menu item ──────────────────────────────────────────────────── */
const MItem: React.FC<{
  icon: string; label: string; onClick: () => void;
  danger?: boolean; theme: string;
}> = ({ icon, label, onClick, danger, theme }) => {
  const text2 = theme === 'dark' ? '#7a7a7a' : '#5a5a5a';
  const hoverBg = danger
    ? 'rgba(255,61,87,0.10)'
    : theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        width: '100%', padding: '10px 14px',
        border: 'none', background: 'transparent',
        color: danger ? RED : text2,
        fontFamily: 'DM Sans, sans-serif', fontSize: 13,
        cursor: 'pointer', textAlign: 'left',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = hoverBg;
        e.currentTarget.style.color = danger ? RED : (theme === 'dark' ? '#f2f2f2' : '#0d0d0d');
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = danger ? RED : text2;
      }}
    >
      <span style={{ width: 16, textAlign: 'center', fontSize: 12 }}>{icon}</span>
      {label}
    </button>
  );
};

export default Nav;
