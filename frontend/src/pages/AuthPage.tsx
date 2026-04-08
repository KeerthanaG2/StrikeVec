import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiLogin, apiSignup, apiListCoaches } from '../api';
import type { CoachInfo } from '../types';
import Nav from '../components/Nav';

const CYAN   = '#00F2FF';
const ORANGE = '#FF6B2B';
const RED    = '#FF3D57';

const inputBase: React.CSSProperties = {
  width: '100%', padding: '11px 14px',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.055)',
  borderRadius: 8, color: '#f2f2f2',
  fontFamily: 'DM Sans, sans-serif', fontSize: 14,
  outline: 'none', transition: 'border-color 0.2s',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontFamily: 'JetBrains Mono, monospace', fontSize: 9,
  color: '#3a3a3a', textTransform: 'uppercase',
  letterSpacing: '0.1em', marginBottom: 6,
};

interface FieldProps {
  label: string; type?: string; value: string;
  onChange: (v: string) => void; placeholder?: string; accentColor?: string;
}
const Field: React.FC<FieldProps> = ({ label, type = 'text', value, onChange, placeholder, accentColor = CYAN }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={labelStyle}>{label}</label>
    <input
      type={type} value={value} placeholder={placeholder}
      onChange={e => onChange(e.target.value)}
      style={inputBase}
      onFocus={e => (e.currentTarget.style.borderColor = accentColor)}
      onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.055)')}
    />
  </div>
);

const AuthPage: React.FC = () => {
  const [params] = useSearchParams();
  const { login } = useAuth();
  const nav = useNavigate();

  const [mode, setMode]       = useState<'login' | 'signup'>(params.get('mode') === 'login' ? 'login' : 'signup');
  const [role, setRole]       = useState<'player' | 'coach'>(params.get('role') === 'coach' ? 'coach' : 'player');
  const [email, setEmail]     = useState('');
  const [pw, setPw]           = useState('');
  const [name, setName]       = useState('');
  const [org, setOrg]         = useState('');
  const [age, setAge]         = useState('');
  const [ht, setHt]           = useState('');
  const [wt, setWt]           = useState('');
  const [coachId, setCoachId] = useState('');
  const [coaches, setCoaches] = useState<CoachInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr]         = useState('');

  useEffect(() => {
    if (mode === 'signup' && role === 'player') {
      apiListCoaches().then(setCoaches).catch(() => {});
    }
  }, [mode, role]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      if (mode === 'login') {
        const r = await apiLogin(email, pw);
        await login(r.access_token, r.refresh_token);
        nav(r.role === 'coach' ? '/coach' : '/player');
      } else {
        const body: Record<string, any> = {
          email, password: pw, full_name: name, role,
          org_name: org || undefined,
        };
        if (role === 'player') {
          if (age)     body.age       = parseInt(age, 10);
          if (ht)      body.height_cm = parseFloat(ht);
          if (wt)      body.weight_kg = parseFloat(wt);
          if (coachId) body.coach_id  = parseInt(coachId, 10);
        }
        const r = await apiSignup(body);
        await login(r.access_token, r.refresh_token);
        nav(r.role === 'coach' ? '/coach' : '/player');
      }
    } catch (ex: any) {
      setErr(ex.message || 'Something went wrong');
    }
    setLoading(false);
  };

  const isLogin  = mode === 'login';
  const isPlayer = role === 'player';
  const accent   = isPlayer ? CYAN : ORANGE;

  return (
    <div style={{ minHeight: '100vh', background: '#050505', display: 'flex', flexDirection: 'column' }}>
      <Nav minimal />

      {/* Ambient glow */}
      <div style={{
        position: 'fixed', top: '35%', left: '50%', transform: 'translate(-50%,-50%)',
        width: 500, height: 500, borderRadius: '50%',
        background: `radial-gradient(circle, ${isPlayer ? 'rgba(0,242,255,0.04)' : 'rgba(255,107,43,0.04)'} 0%, transparent 70%)`,
        pointerEvents: 'none', zIndex: 0, transition: 'background 0.5s',
      }}/>

      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '80px 24px 40px', position: 'relative', zIndex: 1,
      }}>
        <div className="fade-up" style={{
          width: '100%', maxWidth: 420,
          background: 'rgba(255,255,255,0.025)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: `1px solid ${isPlayer ? 'rgba(0,242,255,0.10)' : 'rgba(255,107,43,0.10)'}`,
          borderRadius: 18, padding: '36px 32px',
          boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
          transition: 'border-color 0.4s',
        }}>

          {/* Title */}
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 28, letterSpacing: '0.04em', marginBottom: 6, color: '#f2f2f2' }}>
              {isLogin ? 'AUTHENTICATE' : 'REGISTER'}
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a' }}>
              {isLogin ? 'Enter credentials to access your dashboard' : 'Create your StrikeVec account'}
            </div>
          </div>

          {/* Mode toggle */}
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: 3, marginBottom: 24 }}>
            {(['signup', 'login'] as const).map(m => (
              <button key={m} type="button"
                onClick={() => { setMode(m); setErr(''); }}
                style={{
                  flex: 1, padding: '8px', borderRadius: 6, border: 'none', cursor: 'pointer',
                  background: mode === m ? 'rgba(255,255,255,0.08)' : 'transparent',
                  color: mode === m ? '#f2f2f2' : '#3a3a3a',
                  fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
                  letterSpacing: '0.06em', textTransform: 'uppercase',
                  transition: 'all 0.2s',
                }}
              >
                {m === 'login' ? 'Sign In' : 'Sign Up'}
              </button>
            ))}
          </div>

          <form onSubmit={submit}>
            {/* Role selector — signup only */}
            {!isLogin && (
              <div style={{ marginBottom: 20 }}>
                <label style={labelStyle}>Role</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['player', 'coach'] as const).map(r => (
                    <button key={r} type="button"
                      onClick={() => setRole(r)}
                      style={{
                        flex: 1, padding: '10px', borderRadius: 8, cursor: 'pointer',
                        background: role === r
                          ? (r === 'player' ? 'rgba(0,242,255,0.08)' : 'rgba(255,107,43,0.08)')
                          : 'rgba(255,255,255,0.03)',
                        color: role === r ? (r === 'player' ? CYAN : ORANGE) : '#3a3a3a',
                        border: `1px solid ${role === r ? (r === 'player' ? 'rgba(0,242,255,0.30)' : 'rgba(255,107,43,0.30)') : 'rgba(255,255,255,0.055)'}`,
                        fontFamily: 'Bebas Neue, sans-serif', fontSize: 16, letterSpacing: '0.06em',
                        textTransform: 'uppercase', transition: 'all 0.2s',
                      }}
                    >
                      {r === 'player' ? '🏏 Player' : '🎯 Coach'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Field label="Email"    type="email"    value={email} onChange={setEmail} placeholder="you@example.com"    accentColor={accent} />
            <Field label="Password" type="password" value={pw}    onChange={setPw}    placeholder="Min. 8 characters" accentColor={accent} />

            {!isLogin && (
              <>
                <Field label="Full Name"                                   value={name} onChange={setName} placeholder="Your full name"           accentColor={accent} />
                <Field label={role === 'coach' ? 'Academy / Organisation' : 'Team / Academy'} value={org} onChange={setOrg} placeholder="Your organisation" accentColor={accent} />

                {/* Player-only biometrics — shown dynamically */}
                {isPlayer && (
                  <div style={{
                    background: 'rgba(0,242,255,0.04)',
                    border: '1px solid rgba(0,242,255,0.12)',
                    borderRadius: 10, padding: '16px', marginBottom: 14,
                  }}>
                    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: CYAN, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 14 }}>
                      ◆ Athlete Biometrics
                    </div>

                    {/* Age / Height / Weight */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
                      {[
                        { l: 'Age (yrs)', v: age, s: setAge, ph: '24' },
                        { l: 'Height cm', v: ht,  s: setHt,  ph: '183' },
                        { l: 'Weight kg', v: wt,  s: setWt,  ph: '78' },
                      ].map(f => (
                        <div key={f.l}>
                          <label style={{ ...labelStyle, fontSize: 8 }}>{f.l}</label>
                          <input
                            type="number" value={f.v} placeholder={f.ph}
                            onChange={e => f.s(e.target.value)}
                            style={{ ...inputBase, padding: '9px 10px', fontSize: 13 }}
                            onFocus={e => (e.currentTarget.style.borderColor = CYAN)}
                            onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.055)')}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Coach dropdown */}
                    {coaches.length > 0 && (
                      <div>
                        <label style={{ ...labelStyle, fontSize: 8 }}>Link to Coach (optional)</label>
                        <select
                          value={coachId}
                          onChange={e => setCoachId(e.target.value)}
                          style={{ ...inputBase, cursor: 'pointer' }}
                          onFocus={e => (e.currentTarget.style.borderColor = CYAN)}
                          onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.055)')}
                        >
                          <option value="" style={{ background: '#111' }}>— Select your coach —</option>
                          {coaches.map(c => (
                            <option key={c.id} value={c.id} style={{ background: '#111' }}>
                              {c.full_name} · {c.org_name || c.email}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Error */}
            {err && (
              <div style={{
                background: 'rgba(255,61,87,0.10)',
                border: '1px solid rgba(255,61,87,0.25)',
                borderRadius: 8, padding: '10px 14px', marginBottom: 14,
                fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: RED,
              }}>
                ✕ {err}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', padding: '13px',
                background: loading ? 'rgba(255,255,255,0.05)' : accent,
                color: loading ? '#3a3a3a' : '#050505',
                border: 'none', borderRadius: 8,
                fontFamily: 'Bebas Neue, sans-serif', fontSize: 18, letterSpacing: '0.08em',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.opacity = '0.88'; }}
              onMouseLeave={e => { e.currentTarget.style.opacity = '1'; }}
            >
              {loading ? (
                <>
                  <span style={{
                    width: 14, height: 14, borderRadius: '50%', display: 'inline-block',
                    border: `2px solid rgba(255,255,255,0.15)`,
                    borderTopColor: accent,
                    animation: 'spin 0.7s linear infinite',
                  }}/>
                  PROCESSING...
                </>
              ) : (
                isLogin ? 'AUTHENTICATE →' : `CREATE ${role.toUpperCase()} ACCOUNT →`
              )}
            </button>
          </form>

          {/* Switch link */}
          <div style={{ marginTop: 18, textAlign: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a' }}>
            {isLogin ? 'No account? ' : 'Have an account? '}
            <button
              type="button"
              onClick={() => { setMode(isLogin ? 'signup' : 'login'); setErr(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: accent, fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
            >
              {isLogin ? 'SIGN UP' : 'SIGN IN'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
