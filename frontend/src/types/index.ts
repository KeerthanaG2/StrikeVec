export interface User {
  id: number;
  email: string;
  role: 'admin' | 'coach' | 'player';
  org_name?: string;
  is_active: boolean;
  full_name?: string;
  age?: number;
  height_cm?: number;
  weight_kg?: number;
  avatar_url?: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  role: string;
  user_id: number;
  full_name: string;
}

export interface PlayerCard {
  id: number;
  email: string;
  full_name: string;
  age?: number;
  height_cm?: number;
  weight_kg?: number;
  avatar_url?: string;
  org_name?: string;
  session_count: number;
  last_session?: string;
}

export interface CoachInfo {
  id: number;
  email: string;
  org_name?: string;
  full_name: string;
  avatar_url?: string;
}

export interface Session {
  id: number;
  player_id: number;
  session_date?: string;
  csv_filename?: string;
  status: string;
  ball_count?: number;
  created_at?: string;
}

export interface UploadResponse {
  session_id: number;
  filename: string;
  ball_count?: number;
  status: string;
  message: string;
}

/* ── CSV data shape ─────────────────────────────────────── */
export interface CsvRow {
  timestamp: number;
  acc_x: number;
  acc_y: number;
  acc_z: number;
  gyro_x: number;
  gyro_y: number;
  gyro_z: number;
  heart_rate: number;
  player_load: number;
  /* derived */
  accel_mag?: number;   /* sqrt(x²+y²+z²) */
  gyro_mag?:  number;
  is_peak?:   boolean;  /* acc_z > 5.0 */
  idx?:       number;
}

/* ── In-browser summary after parsing ───────────────────── */
export interface SessionSummary {
  rows: number;
  maxHR: number;
  avgHR: number;
  minHR: number;
  maxLoad: number;
  totalLoad: number;
  peakAccelMag: number;
  peakAccZ: number;
  peakGyroMag: number;
  deliveryPeaks: number;   /* acc_z > 5.0 */
  durationSec: number;
  hrZones: { z1: number; z2: number; z3: number; z4: number; z5: number };
  riskScore: number;       /* 0-100 composite */
}

/* ── Chart data point (down-sampled for render) ─────────── */
export interface ChartPoint {
  t: number;         /* relative seconds */
  acc_z: number;
  acc_x: number;
  acc_y: number;
  gyro_z: number;
  heart_rate: number;
  player_load: number;
  accel_mag: number;
  is_peak: boolean;
}
