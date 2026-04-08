import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiCoachPlayers, apiCoachSessions } from '../api';
import type { PlayerCard, Session } from '../types';
import Nav from '../components/Nav';

const CYAN   = '#00F2FF';
const ORANGE = '#FF6B2B';
const RED    = '#FF3D57';
const GREEN  = '#00E89A';
const AMBER  = '#F5A623';
const PURPLE = '#A78BFA';

/* ── Tiny sparkline SVG ────────────────────────────────────── */
const Spark: React.FC<{ data: number[]; color?: string }> = ({ data, color = CYAN }) => {
  if (!data.length) return null;
  const W = 80, H = 28;
  const min = Math.min(...data), max = Math.max(...data);
  const rng = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1 || 1)) * W;
    const y = H - ((v - min) / rng) * (H - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const lastPt = pts.split(' ').pop()!.split(',');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={parseFloat(lastPt[0])} cy={parseFloat(lastPt[1])} r={2.5} fill={color}/>
    </svg>
  );
};

/* ── Summary pill ──────────────────────────────────────────── */
const Pill: React.FC<{ label: string; value: string | number; color?: string }> = ({ label, value, color = CYAN }) => (
  <div style={{
    background: '#0f0f0f',
    border: '1px solid rgba(255,255,255,0.055)',
    borderLeft: `2px solid ${color}`,
    borderRadius: 10, padding: '14px 18px',
    flex: 1, minWidth: 120,
  }}>
    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>{label}</div>
    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 24, fontWeight: 700, color, fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>{value}</div>
  </div>
);

/* ── Player card ───────────────────────────────────────────── */
const makeTrend = () => Array.from({ length: 7 }, () => Math.floor(Math.random() * 70 + 10));

const PCard: React.FC<{ p: PlayerCard }> = ({ p }) => {
  const trend      = React.useMemo(makeTrend, []);
  const riskColor  = p.session_count > 10 ? ORANGE : p.session_count > 5 ? AMBER : GREEN;
  const riskLabel  = p.session_count > 10 ? 'HIGH LOAD' : p.session_count > 5 ? 'MODERATE' : 'OPTIMAL';
  const initials   = p.full_name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div
      className="fade-up"
      style={{
        background: '#0f0f0f',
        border: '1px solid rgba(255,255,255,0.055)',
        borderRadius: 12, padding: '18px 16px',
        transition: 'all 0.2s', position: 'relative', overflow: 'hidden',
      }}
      onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'rgba(255,255,255,0.10)'; el.style.transform = 'translateY(-2px)'; }}
      onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'rgba(255,255,255,0.055)'; el.style.transform = 'none'; }}
    >
      {/* Corner accent glow */}
      <div style={{ position: 'absolute', top: 0, right: 0, width: 80, height: 80, borderRadius: '50%', background: `radial-gradient(circle, ${riskColor}14 0%, transparent 70%)`, transform: 'translate(30%,-30%)', pointerEvents: 'none' }}/>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{ width: 38, height: 38, borderRadius: 8, background: 'rgba(0,242,255,0.07)', border: '1px solid rgba(0,242,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 12, color: CYAN, flexShrink: 0 }}>
          {initials}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, fontWeight: 700, color: '#f2f2f2', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.full_name}</div>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a' }}>{p.org_name || p.email}</div>
        </div>
        <div style={{ padding: '3px 8px', borderRadius: 3, background: `${riskColor}12`, border: `1px solid ${riskColor}28`, color: riskColor, fontFamily: 'JetBrains Mono, monospace', fontSize: 8, letterSpacing: '0.06em', textTransform: 'uppercase', flexShrink: 0 }}>
          {riskLabel}
        </div>
      </div>

      {/* Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12 }}>
        {[
          { l: 'Age',      v: p.age ? `${p.age}y` : '—' },
          { l: 'Height',   v: p.height_cm ? `${p.height_cm}` : '—' },
          { l: 'Sessions', v: p.session_count },
        ].map(m => (
          <div key={m.l}>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 8, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>{m.l}</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, color: '#7a7a7a', fontVariantNumeric: 'tabular-nums' }}>{m.v}</div>
          </div>
        ))}
      </div>

      {/* Stress trend sparkline */}
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 7, padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 8, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>7-Day Stress Trend</div>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a' }}>
            Score: <span style={{ color: riskColor }}>—</span>
            <span style={{ fontSize: 8, color: '#3a3a3a', marginLeft: 4 }}>(ML pending)</span>
          </div>
        </div>
        <Spark data={trend} color={riskColor}/>
      </div>

      {p.last_session && (
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', marginBottom: 10 }}>
          Last: {new Date(p.last_session).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </div>
      )}

      <button
        style={{ width: '100%', padding: '8px', borderRadius: 7, border: '1px solid rgba(0,242,255,0.18)', background: 'transparent', color: CYAN, fontFamily: 'JetBrains Mono, monospace', fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', cursor: 'pointer', transition: 'all 0.18s' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,242,255,0.08)'; e.currentTarget.style.borderColor = 'rgba(0,242,255,0.40)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'rgba(0,242,255,0.18)'; }}
      >
        Review Raw Data →
      </button>
    </div>
  );
};

/* ── Session row ───────────────────────────────────────────── */
const SC: Record<string, string> = { uploaded: AMBER, processing: CYAN, analyzed: GREEN, error: RED };

const SRow: React.FC<{ s: any }> = ({ s }) => (
  <div
    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 16px', borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
  >
    <span style={{ width: 6, height: 6, borderRadius: '50%', background: SC[s.status] || '#555', flexShrink: 0, boxShadow: `0 0 5px ${SC[s.status] || '#555'}` }}/>
    {s.player_name && <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#f2f2f2', minWidth: 120 }}>{s.player_name}</span>}
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.csv_filename || 'session.csv'}</span>
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#7a7a7a' }}>{s.ball_count != null ? `${s.ball_count} del` : '—'}</span>
    <span style={{ padding: '2px 7px', borderRadius: 3, background: `${SC[s.status] || '#333'}14`, color: SC[s.status] || '#3a3a3a', fontFamily: 'JetBrains Mono, monospace', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.status}</span>
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', whiteSpace: 'nowrap' }}>{s.session_date || ''}</span>
  </div>
);

/* ── Empty state ───────────────────────────────────────────── */
const Empty: React.FC<{ icon: string; title: string; desc: string }> = ({ icon, title, desc }) => (
  <div style={{ textAlign: 'center', padding: '60px 24px' }}>
    <div style={{ fontSize: 36, marginBottom: 14, opacity: 0.2 }}>{icon}</div>
    <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 20, letterSpacing: '0.04em', marginBottom: 8, color: '#f2f2f2' }}>{title}</div>
    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a', maxWidth: 340, margin: '0 auto', lineHeight: 1.7 }}>{desc}</div>
  </div>
);

/* ── MAIN ──────────────────────────────────────────────────── */
const CoachDashboard: React.FC = () => {
  const { user } = useAuth();
  const [players,  setPlayers]  = useState<PlayerCard[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [tab,      setTab]      = useState<'squad' | 'sessions'>('squad');
  const [filter,   setFilter]   = useState('');

  useEffect(() => {
    Promise.all([apiCoachPlayers(), apiCoachSessions()])
      .then(([p, s]) => { setPlayers(p); setSessions(s); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered  = players.filter(p =>
    p.full_name.toLowerCase().includes(filter.toLowerCase()) ||
    (p.org_name || '').toLowerCase().includes(filter.toLowerCase())
  );
  const highCount = players.filter(p => p.session_count > 10).length;
  const modCount  = players.filter(p => p.session_count > 5 && p.session_count <= 10).length;

  return (
    <div style={{ minHeight: '100vh', background: '#050505' }}>
      <Nav />

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '74px 28px 48px' }}>

        {/* Title */}
        <div className="fade-up" style={{ marginBottom: 26 }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: ORANGE, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 8 }}>
            Coach · Command Center · {user?.org_name || user?.email}
          </div>
          <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 32, letterSpacing: '0.04em', color: '#f2f2f2' }}>SQUAD TELEMETRY</div>
        </div>

        {/* Summary pills */}
        <div className="fade-up stagger" style={{ display: 'flex', gap: 10, marginBottom: 26, flexWrap: 'wrap' }}>
          <Pill label="Total Athletes"    value={players.length}  color={CYAN}   />
          <Pill label="High Load"         value={highCount}       color={ORANGE} />
          <Pill label="Moderate"          value={modCount}        color={AMBER}  />
          <Pill label="Total Sessions"    value={sessions.length} color="#7a7a7a"/>
          <Pill label="Pipeline"          value="READY"           color={GREEN}  />
        </div>

        {/* Tabs + search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 18 }}>
          {(['squad', 'sessions'] as const).map(t => (
            <button key={t} type="button" onClick={() => setTab(t)} style={{
              padding: '7px 18px', borderRadius: 6, border: 'none', cursor: 'pointer',
              background: tab === t ? 'rgba(0,242,255,0.10)' : 'transparent',
              color: tab === t ? CYAN : '#3a3a3a',
              fontFamily: 'JetBrains Mono, monospace', fontSize: 9, letterSpacing: '0.1em',
              textTransform: 'uppercase',
              outline: tab === t ? `1px solid rgba(0,242,255,0.25)` : 'none',
              transition: 'all 0.2s',
            }}>
              {t === 'squad' ? `Squad (${players.length})` : `Sessions (${sessions.length})`}
            </button>
          ))}

          {tab === 'squad' && (
            <input
              value={filter} onChange={e => setFilter(e.target.value)}
              placeholder="Search players..."
              style={{
                marginLeft: 'auto', padding: '7px 12px', borderRadius: 6,
                background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)',
                color: '#f2f2f2', fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
                outline: 'none', width: 180, transition: 'border-color 0.2s',
              }}
              onFocus={e => (e.currentTarget.style.borderColor = CYAN)}
              onBlur={e => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.055)')}
            />
          )}
        </div>

        {/* Squad grid */}
        {tab === 'squad' && (
          loading
            ? <div className="stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 12 }}>
                {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 260, borderRadius: 12 }}/>)}
              </div>
            : filtered.length === 0
              ? <Empty icon="👥" title="No Players" desc="Players appear here once they link to your account on signup." />
              : <div className="stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 12 }}>
                  {filtered.map(p => <PCard key={p.id} p={p} />)}
                </div>
        )}

        {/* Sessions table */}
        {tab === 'sessions' && (
          <div style={{ background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 12, padding: '9px 16px', borderBottom: '1px solid rgba(255,255,255,0.055)', background: 'rgba(255,255,255,0.02)' }}>
              {['', 'Player', 'File', 'Balls', 'Status', 'Date'].map((h, i) => (
                <div key={i} style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 8, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.08em', flex: i === 2 || i === 1 ? 1 : '0 0 auto', minWidth: i === 1 ? 120 : undefined }}>
                  {h}
                </div>
              ))}
            </div>
            {loading
              ? <div style={{ padding: 24 }}><div className="skeleton" style={{ height: 200, borderRadius: 8 }}/></div>
              : sessions.length === 0
                ? <Empty icon="📁" title="No Sessions" desc="Sessions appear when players upload CSV data." />
                : sessions.map((s: any) => <SRow key={s.id} s={s} />)
            }
          </div>
        )}
      </div>
    </div>
  );
};

export default CoachDashboard;
