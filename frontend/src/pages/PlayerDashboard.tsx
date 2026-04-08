import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ComposedChart, Line, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { apiPlayerCoach, apiPlayerSessions, apiUploadSession } from '../api';
import { parseCSV, validateCSVHeaders, summarise, toChartData, PEAK_THRESHOLD } from '../utils/parseCSV';
import type { CoachInfo, Session, SessionSummary, ChartPoint } from '../types';
import Nav from '../components/Nav';

/* ── Colour constants (never use CSS vars inside JS style objects) ── */
const CYAN    = '#00F2FF';
const ORANGE  = '#FF6B2B';
const RED     = '#FF3D57';
const GREEN   = '#00E89A';
const AMBER   = '#F5A623';
const PURPLE  = '#A78BFA';
const TEAL    = '#34D399';
const BLUE    = '#60A5FA';

const CHART_ACCZ  = ORANGE;
const CHART_HR    = CYAN;
const CHART_LOAD  = PURPLE;
const CHART_GYROZ = '#F87171';

/* ═══════════════════════════════════════════════
   VITAL CARD
═══════════════════════════════════════════════ */
const VitalCard: React.FC<{
  label: string; value: React.ReactNode;
  unit?: string; color?: string; sub?: string;
}> = ({ label, value, unit, color = CYAN, sub }) => (
  <div style={{
    background: '#0f0f0f',
    border: '1px solid rgba(255,255,255,0.055)',
    borderLeft: `2px solid ${color}`,
    borderRadius: 12, padding: '16px 18px',
    flex: 1, minWidth: 100,
  }}>
    <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>{label}</div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
      <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 26, fontWeight: 700, color, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
        {value ?? '—'}
      </span>
      {unit && <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#3a3a3a' }}>{unit}</span>}
    </div>
    {sub && <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', marginTop: 4 }}>{sub}</div>}
  </div>
);

/* ═══════════════════════════════════════════════
   RISK GAUGE (SVG arc, needle)
═══════════════════════════════════════════════ */
const RiskGauge: React.FC<{ score: number }> = ({ score }) => {
  const s = Math.min(Math.max(score, 0), 100);
  /* Arc spans 180° from left (−90°) to right (+90°).
     At score 0  → needle points left  (angle = −90° in SVG = 270°)
     At score 100 → needle points right (angle = +90° in SVG = 90°) */
  const angleDeg = (s / 100) * 180 - 90;        // −90 … +90
  const rad      = (angleDeg * Math.PI) / 180;
  const cx = 80, cy = 78, r = 56;
  const nx = cx + r * Math.cos(rad);
  const ny = cy + r * Math.sin(rad);

  const arcColor = s >= 75 ? ORANGE : s >= 45 ? AMBER : GREEN;
  const arcLabel = s >= 75 ? 'HIGH RISK' : s >= 45 ? 'MODERATE' : 'OPTIMAL';

  return (
    <svg width={160} height={100} viewBox="0 0 160 100">
      {/* Track */}
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke="#1a1a1a" strokeWidth={10} strokeLinecap="round"/>
      {/* Green zone */}
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx} ${cy - r}`}
        fill="none" stroke={GREEN}  strokeWidth={10} strokeLinecap="round" opacity={0.35}/>
      {/* Amber zone */}
      <path d={`M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx + r * Math.cos(0)} ${cy + r * Math.sin(0)}`}
        fill="none" stroke={AMBER}  strokeWidth={10} strokeLinecap="round" opacity={0.35}/>
      {/* Red zone */}
      <path d={`M ${cx + r * Math.cos(0)} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none" stroke={ORANGE} strokeWidth={10} strokeLinecap="round" opacity={0.35}/>
      {/* Needle */}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={arcColor} strokeWidth={2.5} strokeLinecap="round"/>
      <circle cx={cx} cy={cy} r={5} fill={arcColor}/>
      {/* Labels */}
      <text x={cx} y={cy + 20} textAnchor="middle" fill={arcColor}
        fontFamily="JetBrains Mono, monospace" fontSize={20} fontWeight={700}>{s}</text>
      <text x={cx} y={cy + 34} textAnchor="middle" fill="#3a3a3a"
        fontFamily="JetBrains Mono, monospace" fontSize={8} letterSpacing="1">{arcLabel}</text>
    </svg>
  );
};

/* ═══════════════════════════════════════════════
   HR ZONE BAR
═══════════════════════════════════════════════ */
const HRZoneBar: React.FC<{ zones: SessionSummary['hrZones']; total: number }> = ({ zones, total }) => {
  const zoneData = [
    { label: 'Z1', count: zones.z1, color: TEAL  },
    { label: 'Z2', count: zones.z2, color: BLUE  },
    { label: 'Z3', count: zones.z3, color: AMBER },
    { label: 'Z4', count: zones.z4, color: ORANGE},
    { label: 'Z5', count: zones.z5, color: RED   },
  ];
  return (
    <div>
      <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 10 }}>
        {zoneData.map(z => (
          <div key={z.label} style={{
            flex: z.count || 0,
            background: z.color,
            transition: 'flex 0.6s ease',
            minWidth: z.count ? 2 : 0,
          }}/>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {zoneData.map(z => (
          <div key={z.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: z.color, display: 'inline-block' }}/>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a' }}>
              {z.label} {total ? Math.round(z.count / total * 100) : 0}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════
   CUSTOM TOOLTIP FOR RECHARTS
═══════════════════════════════════════════════ */
const ChartTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(8,8,8,0.97)',
      border: '1px solid rgba(255,255,255,0.10)',
      borderRadius: 8, padding: '10px 14px',
      fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
    }}>
      <div style={{ color: '#3a3a3a', marginBottom: 6 }}>t = {label}s</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color || '#f2f2f2', marginBottom: 2 }}>
          {p.name}: <span style={{ color: '#f2f2f2' }}>
            {typeof p.value === 'number' ? p.value.toFixed(3) : p.value}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ═══════════════════════════════════════════════
   CUSTOM DOT — renders orange glow on acc_z peaks
═══════════════════════════════════════════════ */
const PeakDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!payload?.is_peak) return null;
  return (
    <circle
      cx={cx} cy={cy} r={5}
      fill={ORANGE} stroke="rgba(255,107,43,0.4)" strokeWidth={4}
      style={{ filter: `drop-shadow(0 0 4px ${ORANGE})` }}
    />
  );
};

/* ═══════════════════════════════════════════════
   TELEMETRY CHARTS
═══════════════════════════════════════════════ */
const TelemetryCharts: React.FC<{ data: ChartPoint[]; summary: SessionSummary }> = ({ data, summary }) => {
  const axisProps = {
    tick: { fill: '#3a3a3a', fontSize: 8, fontFamily: 'JetBrains Mono, monospace' } as const,
    tickLine: false as const,
    axisLine: false as const,
  };

  const chartWrap = (title: string, color: string, children: React.ReactNode) => (
    <div style={{ background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 12, padding: '14px 8px 8px' }}>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color, letterSpacing: '0.1em', textTransform: 'uppercase', paddingLeft: 8, marginBottom: 8 }}>
        ◆ {title}
      </div>
      {children}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>

      {/* Legend row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '6px 0', flexWrap: 'wrap' }}>
        {[
          { color: CHART_ACCZ,  line: true,  label: 'acc_z (Impact)' },
          { color: CHART_HR,    line: true,  label: 'heart_rate' },
          { color: CHART_LOAD,  line: true,  label: 'player_load' },
          { color: CHART_GYROZ, line: true,  label: 'gyro_z' },
          { color: ORANGE,      line: false, label: `Peak >5g (${summary.deliveryPeaks})` },
        ].map(l => (
          <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {l.line
              ? <span style={{ width: 16, height: 2, background: l.color, display: 'inline-block' }}/>
              : <span style={{ width: 8, height: 8, borderRadius: '50%', background: l.color, display: 'inline-block', boxShadow: `0 0 6px ${l.color}` }}/>
            }
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a' }}>{l.label}</span>
          </div>
        ))}
      </div>

      {/* ── Chart 1: acc_z with peak dots ── */}
      {chartWrap('Acceleration Impact · acc_z', ORANGE,
        <ResponsiveContainer width="100%" height={150}>
          <ComposedChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradAccZ" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={ORANGE} stopOpacity={0.25}/>
                <stop offset="95%" stopColor={ORANGE} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" vertical={false}/>
            <XAxis dataKey="t" {...axisProps} tickFormatter={v => `${v}s`}/>
            <YAxis {...axisProps} width={32}/>
            <Tooltip content={<ChartTooltip />}/>
            <ReferenceLine
              y={PEAK_THRESHOLD}
              stroke="rgba(255,107,43,0.45)" strokeDasharray="4 2"
              label={{ value: `${PEAK_THRESHOLD}g`, fill: ORANGE, fontSize: 8, fontFamily: 'JetBrains Mono, monospace', position: 'right' }}
            />
            <Area
              type="monotone" dataKey="acc_z"
              stroke={CHART_ACCZ} strokeWidth={1.5}
              fill="url(#gradAccZ)"
              dot={<PeakDot />}
              activeDot={{ r: 4, fill: ORANGE }}
              name="acc_z"
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}

      {/* ── Chart 2: heart_rate ── */}
      {chartWrap('Heart Rate Telemetry · bpm', CYAN,
        <ResponsiveContainer width="100%" height={120}>
          <ComposedChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradHR" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={CYAN} stopOpacity={0.20}/>
                <stop offset="95%" stopColor={CYAN} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" vertical={false}/>
            <XAxis dataKey="t" {...axisProps} tickFormatter={v => `${v}s`}/>
            <YAxis {...axisProps} width={32}/>
            <Tooltip content={<ChartTooltip />}/>
            <Area type="monotone" dataKey="heart_rate" stroke={CHART_HR} strokeWidth={1.5} fill="url(#gradHR)" dot={false} activeDot={{ r: 3, fill: CYAN }} name="heart_rate"/>
          </ComposedChart>
        </ResponsiveContainer>
      )}

      {/* ── Chart 3: player_load + gyro_z ── */}
      {chartWrap('Player Load & Gyro-Z', PURPLE,
        <ResponsiveContainer width="100%" height={120}>
          <ComposedChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradLoad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={PURPLE} stopOpacity={0.15}/>
                <stop offset="95%" stopColor={PURPLE} stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.04)" vertical={false}/>
            <XAxis dataKey="t" {...axisProps} tickFormatter={v => `${v}s`}/>
            <YAxis {...axisProps} width={32}/>
            <Tooltip content={<ChartTooltip />}/>
            <Area type="monotone" dataKey="player_load" stroke={CHART_LOAD} strokeWidth={1.5} fill="url(#gradLoad)" dot={false} activeDot={{ r: 3, fill: PURPLE }} name="player_load"/>
            <Line type="monotone" dataKey="gyro_z" stroke={CHART_GYROZ} strokeWidth={1} dot={false} activeDot={{ r: 3 }} name="gyro_z" opacity={0.7}/>
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
};

/* ═══════════════════════════════════════════════
   UPLOAD PANEL
═══════════════════════════════════════════════ */
type UploadStage = 'idle' | 'validating' | 'uploading' | 'processing' | 'done' | 'error';

const STAGE_LABEL: Record<UploadStage, string> = {
  idle:       'Drop CSV here',
  validating: 'Validating schema...',
  uploading:  'Uploading to server...',
  processing: 'Processing lumbar metrics...',
  done:       'Analysis complete',
  error:      'Upload failed',
};

const STAGE_COLOR: Record<UploadStage, string> = {
  idle:       'rgba(255,255,255,0.055)',
  validating: AMBER,
  uploading:  CYAN,
  processing: CYAN,
  done:       GREEN,
  error:      RED,
};

const UploadPanel: React.FC<{
  onParsed: (chart: ChartPoint[], summary: SessionSummary, session: any) => void;
}> = ({ onParsed }) => {
  const fileRef   = useRef<HTMLInputElement>(null);
  const [stage, setStage]     = useState<UploadStage>('idle');
  const [pct,   setPct]       = useState(0);
  const [err,   setErr]       = useState('');
  const [fname, setFname]     = useState('');
  const [dragging, setDragging] = useState(false);

  const process = useCallback(async (file: File) => {
    setErr(''); setFname(file.name);
    const text = await file.text();

    // 1. Validate headers
    setStage('validating'); setPct(12);
    const { valid, missing } = validateCSVHeaders(text);
    await new Promise(r => setTimeout(r, 500));
    if (!valid) {
      setStage('error');
      setErr(`Missing columns: ${missing.join(', ')}`);
      return;
    }

    // 2. Parse in-browser (fast, no network)
    const rows    = parseCSV(text);
    const summary = summarise(rows);
    const chart   = toChartData(rows);
    setPct(40);

    // 3. Upload to FastAPI
    setStage('uploading'); setPct(55);
    let sessionData: any = null;
    try {
      sessionData = await apiUploadSession(file);
      setPct(76);
    } catch (ex: any) {
      setStage('error');
      setErr(ex.message || 'Upload failed');
      return;
    }

    // 4. Simulate lumbar-metric processing
    setStage('processing');
    for (let p = 76; p <= 96; p += 5) {
      await new Promise(r => setTimeout(r, 160));
      setPct(p);
    }
    setPct(100);
    setStage('done');
    onParsed(chart, summary, sessionData);
  }, [onParsed]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) process(f);
  };

  const reset = () => { setStage('idle'); setPct(0); setErr(''); setFname(''); };
  const isActive = stage !== 'idle' && stage !== 'done' && stage !== 'error';
  const borderColor = dragging ? CYAN : STAGE_COLOR[stage];

  return (
    <div style={{ border: `1px solid ${borderColor}`, borderRadius: 12, overflow: 'hidden', background: '#0f0f0f', transition: 'border-color 0.3s' }}>

      {/* Header bar */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.055)', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{
          width: 7, height: 7, borderRadius: '50%',
          background: STAGE_COLOR[stage],
          boxShadow: `0 0 6px ${STAGE_COLOR[stage]}`,
          display: 'inline-block',
          animation: isActive ? 'pulse 1.2s ease-in-out infinite' : 'none',
        }}/>
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#7a7a7a', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          CSV Upload
        </span>
        {fname && (
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', marginLeft: 'auto', maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fname}
          </span>
        )}
      </div>

      {/* Drop zone body */}
      <div
        onClick={() => (stage === 'idle' || stage === 'done' || stage === 'error') && fileRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        style={{
          padding: '24px 16px', textAlign: 'center',
          cursor: isActive ? 'default' : 'pointer',
          background: dragging ? 'rgba(0,242,255,0.04)' : 'transparent',
          position: 'relative', overflow: 'hidden',
          transition: 'background 0.2s',
          minHeight: 160,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <input ref={fileRef} type="file" accept=".csv" style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; if (f) process(f); e.target.value = ''; }}
        />

        {/* Scan line animation */}
        {isActive && (
          <div style={{
            position: 'absolute', left: 0, right: 0, height: 1, top: 0,
            background: `linear-gradient(to right, transparent, ${STAGE_COLOR[stage]}, transparent)`,
            animation: 'scanDown 1.2s linear infinite',
            pointerEvents: 'none', zIndex: 2,
          }}/>
        )}

        {stage === 'idle' && (
          <>
            <div style={{ fontSize: 28, marginBottom: 10 }}>📡</div>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 16, letterSpacing: '0.04em', marginBottom: 8, color: '#f2f2f2' }}>DROP SESSION CSV</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', lineHeight: 1.8, marginBottom: 14 }}>
              timestamp · acc_x · acc_y · acc_z<br/>
              gyro_x · gyro_y · gyro_z · heart_rate · player_load
            </div>
            <div style={{ display: 'inline-block', padding: '6px 16px', borderRadius: 6, border: '1px solid rgba(0,242,255,0.25)', color: CYAN, fontFamily: 'JetBrains Mono, monospace', fontSize: 9, letterSpacing: '0.08em' }}>
              BROWSE FILES
            </div>
          </>
        )}

        {isActive && (
          <div>
            <div style={{ fontSize: 24, marginBottom: 12 }}>{stage === 'processing' ? '🧮' : '⚡'}</div>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 15, letterSpacing: '0.04em', color: STAGE_COLOR[stage], marginBottom: 12 }}>
              {STAGE_LABEL[stage]}
            </div>
            <div style={{ height: 2, background: '#1a1a1a', borderRadius: 1, overflow: 'hidden', width: '85%', margin: '0 auto' }}>
              <div style={{
                height: '100%', borderRadius: 1,
                background: STAGE_COLOR[stage],
                width: `${pct}%`,
                transition: 'width 0.3s ease',
                boxShadow: `0 0 8px ${STAGE_COLOR[stage]}`,
              }}/>
            </div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', marginTop: 8 }}>{pct}%</div>
          </div>
        )}

        {stage === 'done' && (
          <div>
            <div style={{ fontSize: 22, marginBottom: 10, color: GREEN }}>✓</div>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 15, letterSpacing: '0.04em', color: GREEN, marginBottom: 14 }}>TELEMETRY LOADED</div>
            <button onClick={e => { e.stopPropagation(); reset(); }} style={{ padding: '5px 14px', borderRadius: 6, background: 'transparent', border: '1px solid rgba(255,255,255,0.055)', color: '#7a7a7a', fontFamily: 'JetBrains Mono, monospace', fontSize: 9, cursor: 'pointer', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Upload Another
            </button>
          </div>
        )}

        {stage === 'error' && (
          <div>
            <div style={{ fontSize: 22, marginBottom: 10, color: RED }}>✕</div>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 15, letterSpacing: '0.04em', color: RED, marginBottom: 8 }}>REJECTED</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#7a7a7a', marginBottom: 14, lineHeight: 1.6 }}>{err}</div>
            <button onClick={e => { e.stopPropagation(); reset(); }} style={{ padding: '5px 14px', borderRadius: 6, background: 'transparent', border: `1px solid rgba(255,61,87,0.30)`, color: RED, fontFamily: 'JetBrains Mono, monospace', fontSize: 9, cursor: 'pointer', letterSpacing: '0.06em' }}>
              Retry
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════
   SESSION ROW
═══════════════════════════════════════════════ */
const S_COLOR: Record<string, string> = { uploaded: AMBER, processing: CYAN, analyzed: GREEN, error: RED };
const SessionRow: React.FC<{ s: Session }> = ({ s }) => (
  <div
    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
  >
    <span style={{ width: 6, height: 6, borderRadius: '50%', background: S_COLOR[s.status] || '#555', flexShrink: 0 }}/>
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#7a7a7a', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
      {s.csv_filename || 'session.csv'}
    </span>
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a' }}>
      {s.ball_count != null ? `${s.ball_count} del` : '—'}
    </span>
    <span style={{ padding: '2px 7px', borderRadius: 3, background: `${S_COLOR[s.status] || '#333'}18`, color: S_COLOR[s.status] || '#3a3a3a', fontFamily: 'JetBrains Mono, monospace', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
      {s.status}
    </span>
    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', whiteSpace: 'nowrap' }}>
      {s.session_date || ''}
    </span>
  </div>
);

/* ═══════════════════════════════════════════════
   MAIN PLAYER DASHBOARD
═══════════════════════════════════════════════ */
const PlayerDashboard: React.FC = () => {
  const { user } = useAuth();
  const [coach,    setCoach]    = useState<CoachInfo | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [summary,   setSummary]   = useState<SessionSummary | null>(null);
  const [hasData,   setHasData]   = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([apiPlayerCoach(), apiPlayerSessions()]);
      setCoach(c.coach);
      setSessions(s);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onParsed = useCallback((chart: ChartPoint[], sum: SessionSummary, ses: any) => {
    setChartData(chart);
    setSummary(sum);
    setHasData(true);
    if (ses?.id) setSessions(prev => [ses, ...prev.slice(0, 49)]);
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#050505' }}>
      <Nav />

      {/* Two-column layout below navbar */}
      <div style={{
        paddingTop: 54,
        display: 'grid',
        gridTemplateColumns: '1fr 280px',
        minHeight: 'calc(100vh - 54px)',
      }}>

        {/* ── LEFT: main content ────────────────────────────── */}
        <div style={{ overflowY: 'auto', padding: '24px 20px 48px 28px' }}>

          {/* Page title */}
          <div className="fade-up" style={{ marginBottom: 22 }}>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: CYAN, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 6 }}>
              Player · Performance Hub
            </div>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 28, letterSpacing: '0.04em', color: '#f2f2f2' }}>
              {user?.full_name || 'ATHLETE'}
            </div>
            {user?.org_name && (
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a', marginTop: 2 }}>
                {user.org_name}
              </div>
            )}
          </div>

          {/* Vitals strip */}
          <div className="fade-up stagger" style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
            <VitalCard label="Age"      value={user?.age       ?? '—'} unit="yrs" color={AMBER}  />
            <VitalCard label="Height"   value={user?.height_cm ?? '—'} unit="cm"  color={CYAN}   />
            <VitalCard label="Weight"   value={user?.weight_kg ?? '—'} unit="kg"  color={GREEN}  />
            <VitalCard label="Sessions" value={loading ? '…' : sessions.length}   color={CYAN}   />

            {/* Coach chip */}
            {coach && (
              <div style={{
                background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)',
                borderLeft: `2px solid ${ORANGE}`,
                borderRadius: 12, padding: '12px 14px',
                flex: 1, minWidth: 160,
                display: 'flex', alignItems: 'center', gap: 12,
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Coach</div>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, fontWeight: 700, color: '#f2f2f2' }}>{coach.full_name}</div>
                  <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a' }}>{coach.org_name || ''}</div>
                </div>
                <a
                  href={`mailto:${coach.email}`}
                  style={{
                    padding: '6px 12px', borderRadius: 6,
                    background: 'rgba(255,107,43,0.08)',
                    border: '1px solid rgba(255,107,43,0.25)',
                    color: ORANGE,
                    fontFamily: 'JetBrains Mono, monospace', fontSize: 9,
                    textDecoration: 'none', letterSpacing: '0.06em', textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Contact
                </a>
              </div>
            )}
          </div>

          {/* ── Telemetry OR empty state ───────────────────── */}
          {hasData && summary ? (
            <div className="fade-in">
              {/* Session summary strip */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                <VitalCard label="Deliveries"   value={summary.rows}              color="#7a7a7a"/>
                <VitalCard label="Peak acc_z"   value={summary.peakAccZ}  unit="g"   color={summary.peakAccZ >= PEAK_THRESHOLD ? ORANGE : CYAN}/>
                <VitalCard label="Max HR"       value={summary.maxHR}     unit="bpm" color={CYAN}/>
                <VitalCard label="Total Load"   value={summary.totalLoad}            color={PURPLE}/>
                <VitalCard label="Impact Peaks" value={summary.deliveryPeaks}        color={ORANGE} sub={`acc_z > ${PEAK_THRESHOLD}g`}/>
                <VitalCard label="Duration"     value={summary.durationSec} unit="s" color="#7a7a7a"/>
              </div>

              {/* Stacked charts */}
              <TelemetryCharts data={chartData} summary={summary} />

              {/* HR zones */}
              <div style={{ background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 12, padding: '16px', marginTop: 4 }}>
                <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: CYAN, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12 }}>◆ Heart Rate Zones</div>
                <HRZoneBar zones={summary.hrZones} total={summary.rows} />
              </div>
            </div>
          ) : (
            /* Empty state with ghost skeletons */
            <div className="fade-in" style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center', minHeight: 340,
              border: '1px dashed rgba(255,255,255,0.055)', borderRadius: 16, gap: 14,
            }}>
              <div style={{ fontSize: 36, opacity: 0.2 }}>📡</div>
              <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: 22, letterSpacing: '0.04em', color: '#3a3a3a' }}>NO TELEMETRY LOADED</div>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a' }}>Drop a CSV in the upload panel →</div>
              <div style={{ width: '100%', maxWidth: 540, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 8 }}>
                {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: 80, borderRadius: 8 }}/>)}
              </div>
            </div>
          )}

          {/* Session history */}
          <div style={{ background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 12, overflow: 'hidden', marginTop: 14 }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(255,255,255,0.055)' }}>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                Session History ({sessions.length})
              </span>
            </div>
            {loading
              ? <div style={{ padding: 14 }}>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 36, borderRadius: 6, marginBottom: 6 }}/>)}</div>
              : sessions.length === 0
                ? <div style={{ padding: 28, textAlign: 'center', fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#3a3a3a' }}>No sessions yet</div>
                : sessions.slice(0, 10).map(s => <SessionRow key={s.id} s={s} />)
            }
          </div>
        </div>

        {/* ── RIGHT SIDEBAR ─────────────────────────────────── */}
        <div style={{
          borderLeft: '1px solid rgba(255,255,255,0.055)',
          padding: '24px 16px',
          background: '#0a0a0a',
          overflowY: 'auto',
          display: 'flex', flexDirection: 'column', gap: 14,
        }}>

          {/* Upload panel */}
          <UploadPanel onParsed={onParsed} />

          {/* Risk gauge */}
          <div style={{ background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 12, padding: '16px', textAlign: 'center' }}>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>
              ◆ Health Risk Indicator
            </div>
            <RiskGauge score={summary?.riskScore ?? 0} />
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', marginTop: 6 }}>
              {summary ? 'Live composite score' : 'Upload CSV to compute'}
            </div>
          </div>

          {/* Stats panel (visible after upload) */}
          {summary && (
            <div style={{ background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.055)', borderRadius: 12, padding: '14px' }}>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12 }}>◆ Session Stats</div>
              {[
                { l: 'Avg HR',      v: `${summary.avgHR} bpm`,              c: CYAN   },
                { l: 'Min HR',      v: `${summary.minHR} bpm`,              c: '#7a7a7a'},
                { l: 'Peak Gyro',   v: `${summary.peakGyroMag.toFixed(2)}`, c: CHART_GYROZ },
                { l: 'Peak Accel',  v: `${summary.peakAccelMag.toFixed(2)}g`, c: ORANGE },
                { l: 'Total Load',  v: `${summary.totalLoad}`,              c: PURPLE },
              ].map(row => (
                <div key={row.l} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, color: '#3a3a3a' }}>{row.l}</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: row.c, fontVariantNumeric: 'tabular-nums' }}>{row.v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlayerDashboard;
