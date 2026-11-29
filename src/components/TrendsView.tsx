import type { TelemetryPacket } from '../types/telemetry';
import { StatusBadge } from './StatusBadge';
import { TelemetryChart } from './TelemetryChart';

interface TrendsViewProps {
  vehicles: TelemetryPacket[];
  selectedVehicleId: string | null;
  historyByVehicle: Record<string, TelemetryPacket[]>;
  onSelectVehicle: (vehicleId: string) => void;
  onBackToLive: () => void;
}

export function TrendsView({
  vehicles,
  selectedVehicleId,
  historyByVehicle,
  onSelectVehicle,
  onBackToLive,
}: TrendsViewProps) {
  const availableIds = Array.from(
    new Set([...vehicles.map((v) => v.vehicleId), ...Object.keys(historyByVehicle)])
  );

  const activeId =
    selectedVehicleId && availableIds.includes(selectedVehicleId)
      ? selectedVehicleId
      : availableIds[0] ?? '';

  const activeHistory = activeId ? historyByVehicle[activeId] ?? [] : [];
  const latest =
    vehicles.find((v) => v.vehicleId === activeId) ??
    activeHistory[activeHistory.length - 1] ??
    null;

  return (
    <section aria-labelledby="trends-heading" className="page-screen-fill">
      <div className="panel compact-panel">
        <div className="compact-toolbar">
          <div className="compact-toolbar-title">
            <h1 id="trends-heading" className="page-h1">
              Grafik Tren Sinyal Fisiologis
            </h1>
            {latest && <StatusBadge status={latest.status} />}
          </div>

          <div className="compact-toolbar-actions">
            <label htmlFor="trends-vehicle-select" className="sr-only">
              Pilih unit kendaraan
            </label>
            <select
              id="trends-vehicle-select"
              className="select select-compact"
              value={activeId}
              disabled={availableIds.length === 0}
              onChange={(e) => onSelectVehicle(e.target.value)}
            >
              {availableIds.length === 0 ? (
                <option value="">Belum ada unit</option>
              ) : (
                availableIds.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))
              )}
            </select>

            <button type="button" className="btn btn-compact" onClick={onBackToLive}>
              Kembali ke Pemantauan
            </button>
          </div>
        </div>

        {latest && (
          <div className="focus-status-strip" style={{ marginTop: '0.5rem' }}>
            <span className="meta-chip">
              Pengemudi: <strong>{latest.driverName}</strong>
            </span>
            <span className="meta-chip">
              IK: <strong className="mono">{latest.fatigueIndex.toFixed(2)}</strong>
            </span>
            <span className="meta-chip">
              SpO2:{' '}
              <strong className="mono">
                {latest.spo2Pct !== null ? `${latest.spo2Pct.toFixed(1)}%` : '--'}
              </strong>
            </span>
            <span className="meta-chip">
              HR:{' '}
              <strong className="mono">
                {latest.hrBpm !== null ? `${latest.hrBpm.toFixed(1)} bpm` : '--'}
              </strong>
            </span>
            <span className="meta-chip">
              RMSSD:{' '}
              <strong className="mono">
                {latest.rmssdMs !== null ? `${latest.rmssdMs.toFixed(1)} ms` : '--'}
              </strong>
            </span>
            <span className="meta-chip">
              SQI: <strong className="mono">{latest.sqiPct}%</strong>
            </span>
          </div>
        )}
      </div>

      {!activeId ? (
        <div className="state-box">
          <strong>Belum ada unit yang mengirimkan telemetri</strong>
          <p className="muted-text" style={{ margin: 0 }}>
            Hubungkan broker EMQX Cloud atau aktifkan Mode Simulasi dari bilah atas untuk
            menampilkan grafik tren Indeks Kelelahan, SpO2, dan HRV.
          </p>
        </div>
      ) : (
        <div className="trends-chart-fill">
          <TelemetryChart records={activeHistory} vehicleId={activeId} />
        </div>
      )}
    </section>
  );
}
