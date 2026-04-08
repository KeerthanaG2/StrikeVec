import type { CsvRow, SessionSummary, ChartPoint } from '../types';

export const REQUIRED_COLS = [
  'timestamp','acc_x','acc_y','acc_z',
  'gyro_x','gyro_y','gyro_z','heart_rate','player_load',
];

export const PEAK_THRESHOLD = 5.0; // acc_z g-force threshold

export const validateCSVHeaders = (text: string) => {
  const firstLine = text.split('\n')[0].toLowerCase();
  const headers = firstLine.split(',').map(h => h.trim());

  const required = ['timestamp', 'acc_x', 'acc_y', 'acc_z', 'gyro_x', 'gyro_y', 'gyro_z'];
  
  const missing = required.filter(h => !headers.includes(h));
  return { valid: missing.length === 0, missing };
};

export function parseCSV(text: string): CsvRow[] {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());

  return lines.slice(1)
    .filter(l => l.trim() !== '')
    .map((line, idx) => {
      const vals = line.split(',');
      const get  = (col: string) => parseFloat(vals[headers.indexOf(col)] ?? '0') || 0;
      const ax = get('acc_x'), ay = get('acc_y'), az = get('acc_z');
      const gx = get('gyro_x'), gy = get('gyro_y'), gz = get('gyro_z');
      const accel_mag = Math.sqrt(ax**2 + ay**2 + az**2);
      const gyro_mag  = Math.sqrt(gx**2 + gy**2 + gz**2);
      return {
        timestamp:   get('timestamp'),
        acc_x: ax, acc_y: ay, acc_z: az,
        gyro_x: gx, gyro_y: gy, gyro_z: gz,
        heart_rate:  get('heart_rate'),
        player_load: get('player_load'),
        accel_mag: Math.round(accel_mag * 1000) / 1000,
        gyro_mag:  Math.round(gyro_mag  * 1000) / 1000,
        is_peak: az > PEAK_THRESHOLD,
        idx,
      };
    });
}

export function summarise(rows: CsvRow[]): SessionSummary {
  if (!rows.length) return {
    rows:0, maxHR:0, avgHR:0, minHR:0, maxLoad:0, totalLoad:0,
    peakAccelMag:0, peakAccZ:0, peakGyroMag:0, deliveryPeaks:0,
    durationSec:0, hrZones:{z1:0,z2:0,z3:0,z4:0,z5:0}, riskScore:0,
  };

  const hrs    = rows.map(r => r.heart_rate);
  const loads  = rows.map(r => r.player_load);
  const accels = rows.map(r => r.accel_mag!);
  const accZs  = rows.map(r => r.acc_z);
  const gyros  = rows.map(r => r.gyro_mag!);

  const maxHR    = Math.max(...hrs);
  const avgHR    = Math.round(hrs.reduce((a,b)=>a+b,0)/hrs.length);
  const minHR    = Math.min(...hrs.filter(h=>h>0));
  const totalLoad= Math.round(loads.reduce((a,b)=>a+b,0)*100)/100;
  const peakAccZ = Math.round(Math.max(...accZs)*100)/100;
  const deliveryPeaks = rows.filter(r=>r.is_peak).length;

  const durationSec = rows.length > 1
    ? Math.round((rows[rows.length-1].timestamp - rows[0].timestamp) / 1000)
    : 0;

  // HR zones (% of max HR: <60,60-70,70-80,80-90,>90)
  const zones = {z1:0,z2:0,z3:0,z4:0,z5:0};
  hrs.forEach(h => {
    const pct = h / maxHR * 100;
    if      (pct < 60) zones.z1++;
    else if (pct < 70) zones.z2++;
    else if (pct < 80) zones.z3++;
    else if (pct < 90) zones.z4++;
    else               zones.z5++;
  });

  // Risk score 0-100
  const hrRisk    = Math.min((maxHR / 200) * 40, 40);
  const accelRisk = Math.min((peakAccZ / 8) * 30, 30);
  const peakRisk  = Math.min((deliveryPeaks / (rows.length || 1)) * 100 * 0.3, 30);
  const riskScore = Math.round(hrRisk + accelRisk + peakRisk);

  return {
    rows: rows.length, maxHR, avgHR, minHR,
    maxLoad: Math.max(...loads),
    totalLoad, peakAccelMag: Math.max(...accels),
    peakAccZ, peakGyroMag: Math.max(...gyros),
    deliveryPeaks, durationSec, hrZones: zones, riskScore,
  };
}

/* Down-sample to ~500 points max for smooth chart render */
export function toChartData(rows: CsvRow[], maxPts = 500): ChartPoint[] {
  if (!rows.length) return [];
  const step = Math.max(1, Math.floor(rows.length / maxPts));
  const t0 = rows[0].timestamp;
  return rows
    .filter((_, i) => i % step === 0)
    .map(r => ({
      t:           Math.round((r.timestamp - t0) / 1000),
      acc_z:       r.acc_z,
      acc_x:       r.acc_x,
      acc_y:       r.acc_y,
      gyro_z:      r.gyro_z,
      heart_rate:  r.heart_rate,
      player_load: r.player_load,
      accel_mag:   r.accel_mag!,
      is_peak:     r.is_peak!,
    }));
}
