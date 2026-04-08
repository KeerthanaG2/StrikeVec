import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Nav from '../components/Nav';

/* ── Animated counter ─────────────────────────────────────── */
const Counter: React.FC<{ to: number; suffix?: string }> = ({ to, suffix = '' }) => {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const tick = (now: number) => {
      const pct   = Math.min((now - start) / 1800, 1);
      const eased = 1 - Math.pow(1 - pct, 3);
      setVal(Math.round(eased * to));
      if (pct < 1) requestAnimationFrame(tick);
    };
    const id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return <>{val}{suffix}</>;
};

/* ── Animated telemetry canvas line ──────────────────────── */
const TelemetryLine: React.FC<{ color: string; delay?: number; amp?: number }> = ({ color, delay = 0, amp = 1 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let frame = 0;
    let raf = 0;
    const W = canvas.width, H = canvas.height;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      for (let x = 0; x < W; x++) {
        const t = (x / W) * Math.PI * 6 + frame * 0.025 + delay;
        const y = H / 2
          + Math.sin(t) * (H / 3 * amp)
          + Math.sin(t * 2.4) * (H / 6)
          + Math.sin(t * 0.4) * (H / 10);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      frame++;
      raf = requestAnimationFrame(draw);
    };
    const tid = window.setTimeout(draw, delay * 200);
    return () => { window.clearTimeout(tid); cancelAnimationFrame(raf); };
  }, [color, delay, amp]);
  return <canvas ref={ref} width={1000} height={56} style={{ width: '100%', height: 56, display: 'block' }} />;
};

/* ── Feature pill ────────────────────────────────────────── */
const Pill: React.FC<{ icon: string; label: string }> = ({ icon, label }) => (
  <div
    style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.055)',
      borderRadius: 100, padding: '7px 14px',
      fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
      color: '#7a7a7a', letterSpacing: '0.04em',
      transition: 'all 0.2s', cursor: 'default',
    }}
    onMouseEnter={e => {
      const el = e.currentTarget as HTMLElement;
      el.style.borderColor = '#00F2FF';
      el.style.color = '#00F2FF';
      el.style.background = 'rgba(0,242,255,0.08)';
    }}
    onMouseLeave={e => {
      const el = e.currentTarget as HTMLElement;
      el.style.borderColor = 'rgba(255,255,255,0.055)';
      el.style.color = '#7a7a7a';
      el.style.background = 'rgba(255,255,255,0.03)';
    }}
  >
    {icon} {label}
  </div>
);

/* ── MAIN ─────────────────────────────────────────────────── */
const Landing: React.FC = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const parallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => {
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = `translateY(${window.scrollY * 0.2}px)`;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const cta = () => nav(user ? (user.role === 'coach' ? '/coach' : '/player') : '/auth');

  const features: [string, string][] = [
    ['📡', 'MULTI-AXIS KINEMATICS'], ['❤️', 'PHYSIOLOGICAL LOAD'],
    ['⚖️', 'TOTAL MECHANICAL WORK'],  ['🔺', 'HIGH-IMPACT THRESHOLD'],
    ['🧠', 'INJURY PREDICITIVE INDEX'],   ['👥', 'BIOMETRIC PROFILING'],
  ];

  const stats = [
    { label: 'Spatial Axes', to: 9,   suffix: '',    unit: 'fields'  },
    { label: 'Biometric Capture',    to: 200, suffix: 'Hz',  unit: ''        },
    { label: 'G-Force Tolerance',   to: 8,   suffix: 'g',   unit: ' max'    },
    { label: 'Predictive Vectors',   to: 12,  suffix: '',    unit: 'factors' },
  ];

  const steps = [
    { n: '01', t: 'KINEMATIC INTEGRATION', d: 'Instant validation of multi-axis force data. We handle the telemetry architecture so you can focus on the performance implications immediately.',  c: '#00F2FF' },
    { n: '02', t: 'PEAK FORCE DETECTION',  d: 'Identify maximum force signatures per delivery. Isolate high-impact impact events across acceleration and rotational axes in microseconds.',     c: '#FF6B2B' },
    { n: '03', t: 'Telemetry Render', d: 'Stacked Recharts time-series. Dynamic rendering that correlates heart rate, force spikes, and total work-rate.',     c: '#00F2FF' },
    { n: '04', t: 'Risk Score',       d: 'Proactive load management utilizing integrated fatigue metrics. Our algorithms analyze cumulative stress density and physiological markers to forecast acute risk thresholds.',          c: '#FF6B2B' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#050505', overflowX: 'hidden' }}>
      <Nav minimal />

      {/* ── HERO ──────────────────────────────────────────────── */}
      <section style={{
        minHeight: '100vh',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        position: 'relative', overflow: 'hidden',
        padding: '80px 24px 60px',
      }}>
        {/* Grid overlay */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.025) 1px,transparent 1px)',
          backgroundSize: '70px 70px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 20%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 20%, transparent 100%)',
        }}/>

        {/* Ambient glows */}
        <div style={{ position: 'absolute', top: '25%', left: '50%', transform: 'translate(-50%,-50%)', width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,242,255,0.04) 0%, transparent 70%)', pointerEvents: 'none' }}/>
        <div style={{ position: 'absolute', bottom: '15%', right: '8%', width: 350, height: 350, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,107,43,0.05) 0%, transparent 70%)', pointerEvents: 'none' }}/>

        {/* Animated telemetry lines (parallax) */}
        <div ref={parallaxRef} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', opacity: 0.12, pointerEvents: 'none', padding: '60px 0' }}>
          <TelemetryLine color="#00F2FF" delay={0}   amp={0.9} />
          <TelemetryLine color="#FF6B2B" delay={1}   amp={1.2} />
          <TelemetryLine color="#A78BFA" delay={0.5} amp={0.6} />
          <TelemetryLine color="#00F2FF" delay={2}   amp={0.8} />
          <TelemetryLine color="#FF6B2B" delay={1.5} amp={0.7} />
        </div>

        {/* Content */}
        <div style={{ position: 'relative', zIndex: 1, textAlign: 'center', maxWidth: 860 }}>
          {/* Live chip */}
          <div className="fade-up" style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'rgba(0,242,255,0.06)', border: '1px solid rgba(0,242,255,0.18)',
            borderRadius: 100, padding: '6px 16px', marginBottom: 36,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#00F2FF', display: 'inline-block', animation: 'pulse 1.8s ease-in-out infinite', boxShadow: '0 0 10px #00F2FF' }}/>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#00F2FF', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
              StrikeVec Analytics · 2026
            </span>
          </div>

          {/* Headline — Bebas Neue for hard sports-tech impact */}
          <h1 className="fade-up" style={{
            fontFamily: 'Bebas Neue, sans-serif',
            fontSize: 'clamp(72px, 12vw, 140px)',
            lineHeight: 0.9, letterSpacing: '0.04em',
            marginBottom: 32, animationDelay: '0.08s',
          }}>
            <span style={{ color: '#f2f2f2', display: 'block' }}>STRIKEVEC</span>
            <span style={{ color: '#00F2FF', display: 'block', textShadow: '0 0 60px rgba(0,242,255,0.35)' }}>ELITE LUMBAR PRECISION</span>
          </h1>

          <p className="fade-up" style={{
            color: '#7a7a7a', fontSize: 17, lineHeight: 1.75,
            maxWidth: 500, margin: '0 auto 44px', animationDelay: '0.16s',
          }}>
            Real-time biomechanical telemetry for elite cricket bowlers.
            Predict stress. Prevent injury. Extend careers.
          </p>

          {/* CTA buttons */}
          <div className="fade-up" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', animationDelay: '0.24s' }}>
            <button
              onClick={cta}
              style={{
                background: '#00F2FF', color: '#050505',
                border: 'none', borderRadius: 8,
                padding: '14px 36px',
                fontFamily: 'Bebas Neue, sans-serif', fontSize: 18, letterSpacing: '0.08em',
                cursor: 'pointer', transition: 'all 0.2s',
              }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.04)'; e.currentTarget.style.boxShadow = '0 0 40px rgba(0,242,255,0.30)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}
            >
              {user ? 'OPEN DASHBOARD' : 'GET ACCESS'}
            </button>
            {!user && (
              <button
                onClick={() => nav('/auth?mode=login')}
                style={{
                  background: 'transparent', color: '#7a7a7a',
                  border: '1px solid rgba(255,255,255,0.10)',
                  borderRadius: 8, padding: '14px 28px',
                  fontFamily: 'DM Sans, sans-serif', fontSize: 15,
                  cursor: 'pointer', transition: 'all 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)'; e.currentTarget.style.color = '#f2f2f2'; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.10)'; e.currentTarget.style.color = '#7a7a7a'; }}
              >
                Sign In
              </button>
            )}
          </div>

          {/* Feature pills */}
          <div className="fade-up" style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 36, animationDelay: '0.32s' }}>
            {features.map(([icon, label]) => <Pill key={label} icon={icon} label={label} />)}
          </div>
        </div>

        {/* Scroll cue */}
        <div style={{ position: 'absolute', bottom: 28, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Scroll</span>
          <div style={{ width: 1, height: 32, background: 'linear-gradient(to bottom, #3a3a3a, transparent)' }}/>
        </div>
      </section>

      {/* ── STATS BAR ────────────────────────────────────────── */}
      <section style={{ borderTop: '1px solid rgba(255,255,255,0.055)', borderBottom: '1px solid rgba(255,255,255,0.055)', padding: '52px 24px', background: '#0a0a0a' }}>
        <div style={{ maxWidth: 900, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)' }}>
          {stats.map((m, i) => (
            <div key={m.label} style={{ padding: '0 32px', borderRight: i < 3 ? '1px solid rgba(255,255,255,0.055)' : 'none' }}>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 10 }}>{m.label}</div>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 44, fontWeight: 700, color: i % 2 === 0 ? '#00F2FF' : '#FF6B2B', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                <Counter to={m.to} suffix={m.suffix} />
                {m.unit && <span style={{ fontSize: 13, color: '#3a3a3a', fontWeight: 400, marginLeft: 4 }}>{m.unit}</span>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── PIPELINE STEPS ───────────────────────────────────── */}
      <section style={{ maxWidth: 1000, margin: '0 auto', padding: '100px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 60 }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 18, color: '#00F2FF', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 14 }}>The Performance Engine</div>
          <h2 style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 'clamp(36px,5vw,60px)', letterSpacing: '0.04em', color: '#f2f2f2' }}>FROM SENSOR TO INSIGHT</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 18, overflow: 'hidden' }}>
          {steps.map((s, i) => (
            <div key={s.n} className="fade-up" style={{
              padding: '32px 28px', background: '#0a0a0a',
              borderRight: i < 3 ? '1px solid rgba(255,255,255,0.055)' : 'none',
              animationDelay: `${i * 0.08}s`,
            }}>
              <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 52, color: s.c, opacity: 0.2, lineHeight: 1, marginBottom: 14 }}>{s.n}</div>
              <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 21, letterSpacing: '0.04em', marginBottom: 10, color: '#f2f2f2' }}>{s.t}</div>
              <div style={{ color: '#7a7a7a', fontSize: 13, lineHeight: 1.7 }}>{s.d}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── ROLE CARDS ───────────────────────────────────────── */}
      <section style={{ borderTop: '1px solid rgba(255,255,255,0.055)', padding: '80px 24px', background: '#0a0a0a' }}>
        <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

          {/* Coach */}
          <div style={{ padding: '36px 32px', background: 'rgba(255,107,43,0.03)', border: '1px solid rgba(255,107,43,0.14)', borderRadius: 18 }}>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#FF6B2B', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>For Coaches</div>
            <h3 style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 32, letterSpacing: '0.04em', marginBottom: 20, color: '#f2f2f2' }}>FOR COACHES</h3>
            <ul style={{ listStyle: 'none', color: '#7a7a7a', fontSize: 13, lineHeight: 2.2 }}>
              {['Squad telemetry grid', 'Per-player load thresholds', 'Session CSV review', 'Live stress alerts'].map(item => (
                <li key={item} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: '#FF6B2B', fontSize: 8 }}>◆</span>{item}
                </li>
              ))}
            </ul>
            <button
              onClick={() => nav('/auth?mode=signup&role=coach')}
              style={{
                marginTop: 24, width: '100%', padding: '12px', borderRadius: 8,
                background: '#FF6B2B', color: '#050505', border: 'none',
                fontFamily: 'Bebas Neue, sans-serif', fontSize: 18, letterSpacing: '0.06em',
                cursor: 'pointer', transition: 'all 0.2s',
              }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 0 30px rgba(255,107,43,0.30)'; }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; }}
            >COACH SIGNUP</button>
          </div>

          {/* Player */}
          <div style={{ padding: '36px 32px', background: 'rgba(0,242,255,0.03)', border: '1px solid rgba(0,242,255,0.14)', borderRadius: 18 }}>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#00F2FF', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 16 }}>For Players</div>
            <h3 style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 32, letterSpacing: '0.04em', marginBottom: 20, color: '#f2f2f2' }}>FOR PLAYERS</h3>
            <ul style={{ listStyle: 'none', color: '#7a7a7a', fontSize: 13, lineHeight: 2.2 }}>
              {['Biomechanical vitals display', 'Drag-and-drop CSV upload', 'Telemetry replay charts', 'HR zones & impact peaks'].map(item => (
                <li key={item} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: '#00F2FF', fontSize: 8 }}>◆</span>{item}
                </li>
              ))}
            </ul>
            <button
              onClick={() => nav('/auth?mode=signup&role=player')}
              style={{
                marginTop: 24, width: '100%', padding: '12px', borderRadius: 8,
                background: 'transparent', color: '#00F2FF',
                border: '1px solid rgba(0,242,255,0.30)',
                fontFamily: 'Bebas Neue, sans-serif', fontSize: 18, letterSpacing: '0.06em',
                cursor: 'pointer', transition: 'all 0.2s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,242,255,0.08)'; e.currentTarget.style.boxShadow = '0 0 30px rgba(0,242,255,0.20)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.boxShadow = 'none'; }}
            >PLAYER SIGNUP</button>
          </div>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.055)', padding: '28px', textAlign: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', letterSpacing: '0.12em' }}>
        © 2026 STRIKEVEC · LUMBAR STRESS PREDICTION PLATFORM
      </footer>
    </div>
  );
};

export default Landing;
