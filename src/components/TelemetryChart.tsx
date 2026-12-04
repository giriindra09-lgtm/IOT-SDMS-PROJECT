import { useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TelemetryPacket } from '../types/telemetry';

interface TelemetryChartProps {
  records: TelemetryPacket[];
  vehicleId: string;
}

type ChartMode = 'fatigue' | 'hrv';

interface ChartRow {
  t: string;
  ik: number;
  spo2: number | null;
  hr: number | null;
  rmssd: number | null;
}

function formatAxisTime(iso: string | undefined): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const AXIS_TICK = {
  fontSize: 10,
  fontFamily: 'var(--font-mono)',
  fill: 'var(--ink-muted)',
} as const;

interface ChartTipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    dataKey?: string | number;
    value?: number | string | null;
    color?: string;
  }>;
  mode: ChartMode;
}

function ChartTip({ active, label, payload, mode }: ChartTipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const byKey = new Map(payload.map((p) => [String(p.dataKey), p]));
  const rows: Array<{ name: string; text: string; color?: string }> = [];
  if (mode === 'fatigue') {
    const ik = byKey.get('ik');
    if (ik && typeof ik.value === 'number') {
      rows.push({ name: 'Indeks Kelelahan', text: ik.value.toFixed(2), color: ik.color });
    }
    const spo2 = byKey.get('spo2');
    if (spo2 && typeof spo2.value === 'number') {
      rows.push({ name: 'SpO2', text: `${spo2.value.toFixed(1)}%`, color: spo2.color });
    }
  } else {
    const rmssd = byKey.get('rmssd');
    if (rmssd && typeof rmssd.value === 'number') {
      rows.push({ name: 'RMSSD', text: `${rmssd.value.toFixed(1)} ms`, color: rmssd.color });
    }
    const hr = byKey.get('hr');
    if (hr && typeof hr.value === 'number') {
      rows.push({ name: 'Detak Jantung', text: `${hr.value.toFixed(1)} bpm`, color: hr.color });
    }
  }
  if (rows.length === 0) return null;
  return (
    <div className="chart-tip" role="status">
      <div className="chart-tip-time mono">{label}</div>
      {rows.map((r) => (
        <div key={r.name} className="chart-tip-row">
          <span className="chart-tip-dot" style={{ background: r.color }} />
          <span>{r.name}</span>
          <strong className="mono">{r.text}</strong>
        </div>
      ))}
    </div>
  );
}

export function TelemetryChart({ records, vehicleId }: TelemetryChartProps) {
  const [mode, setMode] = useState<ChartMode>('fatigue');

  if (records.length < 2) {
    return (
      <section className="panel" aria-label="Grafik tren telemetri">
        <div className="panel-header">
          <h3 className="panel-title">
            Bagaimana tren Indeks Kelelahan dan SpO2 untuk {vehicleId}?
          </h3>
        </div>
        <div className="state-box" style={{ padding: '1.25rem' }}>
          <p className="muted-text" style={{ margin: 0 }}>
            Menunggu minimal 2 paket telemetri berurutan untuk menggambar kurva tren sinyal.
          </p>
        </div>
      </section>
    );
  }

  const slice = records.slice(-36);
  const data: ChartRow[] = slice.map((r) => ({
    t: formatAxisTime(r.timestamp),
    ik: r.fatigueIndex,
    spo2: r.spo2Pct,
    hr: r.hrBpm,
    rmssd: r.rmssdMs,
  }));

  const hrValues = slice.map((r) => r.hrBpm).filter((v): v is number => v !== null);
  const rmssdValues = slice.map((r) => r.rmssdMs).filter((v): v is number => v !== null);

  const hrMin = hrValues.length ? Math.floor(Math.min(...hrValues) - 5) : 50;
  const hrMax = hrValues.length ? Math.ceil(Math.max(...hrValues) + 5) : 110;
  const rmssdMin = rmssdValues.length ? Math.floor(Math.min(...rmssdValues) - 5) : 20;
  const rmssdMax = rmssdValues.length ? Math.ceil(Math.max(...rmssdValues) + 5) : 90;

  const latest = slice[slice.length - 1];
  const peakIk = Math.max(...slice.map((r) => r.fatigueIndex));
  const minSpo2Candidates = slice
    .map((r) => r.spo2Pct)
    .filter((v): v is number => v !== null);
  const minSpo2 = minSpo2Candidates.length ? Math.min(...minSpo2Candidates) : null;

  return (
    <section className="panel chart-panel" aria-label="Grafik tren sinyal fisiologis">
      <div className="panel-header">
        <h3 className="panel-title">
          {mode === 'fatigue'
            ? `Bagaimana tren Indeks Kelelahan dan SpO2 pada ${vehicleId}?`
            : `Bagaimana perubahan RMSSD HRV dan Detak Jantung pada ${vehicleId}?`}
        </h3>

        <div className="filter-row" role="group" aria-label="Pilih seri grafik">
          <button
            type="button"
            className="filter-btn"
            aria-pressed={mode === 'fatigue'}
            onClick={() => setMode('fatigue')}
          >
            IK &amp; SpO2
          </button>
          <button
            type="button"
            className="filter-btn"
            aria-pressed={mode === 'hrv'}
            onClick={() => setMode('hrv')}
          >
            HRV &amp; HR
          </button>
        </div>
      </div>

      <div
        className="chart-recharts"
        role="img"
        aria-label={
          mode === 'fatigue'
            ? `Grafik garis Indeks Kelelahan dan SpO2 untuk ${vehicleId}`
            : `Grafik garis RMSSD dan detak jantung untuk ${vehicleId}`
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="sdmsIkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--border-control)"
              strokeOpacity={0.35}
              vertical={false}
            />
            <XAxis
              dataKey="t"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: 'var(--border-control)' }}
              interval="preserveStartEnd"
              minTickGap={48}
            />
            {/* PENTING: anak ComposedChart tidak boleh dibungkus fragment —
                Recharts v2 tidak bisa membaca sumbu/seri di dalam <></>. */}
            {mode === 'fatigue' && (
              <YAxis
                yAxisId="ik"
                domain={[0, 1]}
                ticks={[0, 0.45, 0.75, 1]}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={36}
              />
            )}
            {mode === 'fatigue' && (
              <YAxis
                yAxisId="spo2"
                orientation="right"
                domain={[88, 100]}
                ticks={[88, 94, 100]}
                tick={{ ...AXIS_TICK, fill: 'var(--chart-2)' }}
                tickLine={false}
                axisLine={false}
                width={38}
                tickFormatter={(v: number) => `${v}%`}
              />
            )}
            {mode === 'fatigue' && (
              <ReferenceLine
                yAxisId="ik"
                y={0.45}
                stroke="var(--status-waspada-fg)"
                strokeDasharray="4 4"
                label={{
                  value: 'T1 0.45',
                  position: 'insideTopLeft',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  fill: 'var(--status-waspada-fg)',
                }}
              />
            )}
            {mode === 'fatigue' && (
              <ReferenceLine
                yAxisId="ik"
                y={0.75}
                stroke="var(--status-kritis-fg)"
                strokeDasharray="4 4"
                label={{
                  value: 'T2 0.75',
                  position: 'insideTopLeft',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                  fill: 'var(--status-kritis-fg)',
                }}
              />
            )}
            {mode === 'fatigue' && (
              <Area
                yAxisId="ik"
                type="monotone"
                dataKey="ik"
                stroke="var(--chart-1)"
                strokeWidth={2.4}
                fill="url(#sdmsIkFill)"
                dot={false}
                activeDot={{ r: 3.5 }}
                animationDuration={500}
              />
            )}
            {mode === 'fatigue' && (
              <Line
                yAxisId="spo2"
                type="monotone"
                dataKey="spo2"
                stroke="var(--chart-2)"
                strokeWidth={2}
                strokeDasharray="6 3"
                dot={false}
                activeDot={{ r: 3 }}
                connectNulls
                animationDuration={500}
              />
            )}
            {mode === 'hrv' && (
              <YAxis
                yAxisId="rmssd"
                domain={[rmssdMin, rmssdMax]}
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={(v: number) => `${v}ms`}
              />
            )}
            {mode === 'hrv' && (
              <YAxis
                yAxisId="hr"
                orientation="right"
                domain={[hrMin, hrMax]}
                tick={{ ...AXIS_TICK, fill: 'var(--chart-4)' }}
                tickLine={false}
                axisLine={false}
                width={34}
              />
            )}
            {mode === 'hrv' && (
              <Area
                yAxisId="rmssd"
                type="monotone"
                dataKey="rmssd"
                stroke="var(--chart-1)"
                strokeWidth={2.4}
                fill="url(#sdmsIkFill)"
                dot={false}
                activeDot={{ r: 3.5 }}
                connectNulls
                animationDuration={500}
              />
            )}
            {mode === 'hrv' && (
              <Line
                yAxisId="hr"
                type="monotone"
                dataKey="hr"
                stroke="var(--chart-4)"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={false}
                activeDot={{ r: 3 }}
                connectNulls
                animationDuration={500}
              />
            )}
            <Tooltip
              content={<ChartTip mode={mode} />}
              cursor={{ stroke: 'var(--border-control)', strokeDasharray: '3 3' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="chart-summary-row mono">
        {mode === 'fatigue' ? (
          <>
            <span>Garis penuh: IK terkini {latest.fatigueIndex.toFixed(2)} (puncak {peakIk.toFixed(2)})</span>
            <span>
              Garis putus: SpO2 terkini {latest.spo2Pct !== null ? `${latest.spo2Pct.toFixed(1)}%` : '--'}
              {minSpo2 !== null ? ` (terendah ${minSpo2.toFixed(1)}%)` : ''}
            </span>
          </>
        ) : (
          <>
            <span>
              Garis penuh: RMSSD {latest.rmssdMs !== null ? `${latest.rmssdMs.toFixed(1)} ms` : '--'}
            </span>
            <span>
              Garis putus: HR {latest.hrBpm !== null ? `${latest.hrBpm.toFixed(1)} bpm` : '--'}
            </span>
          </>
        )}
      </div>
    </section>
  );
}
