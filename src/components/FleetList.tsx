import { motion } from 'motion/react';
import type { FatigueStatus, TelemetryPacket } from '../types/telemetry';
import { formatHapticLabel, StatusBadge } from './StatusBadge';

export type FleetFilter = 'ALL' | FatigueStatus;

interface FleetListProps {
  vehicles: TelemetryPacket[];
  selectedVehicleId: string | null;
  filter: FleetFilter;
  onFilterChange: (filter: FleetFilter) => void;
  onSelectVehicle: (vehicleId: string) => void;
}

const FILTER_OPTIONS: { id: FleetFilter; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'KRITIS', label: 'Kritis' },
  { id: 'WASPADA', label: 'Waspada' },
  { id: 'NORMAL', label: 'Normal' },
];

const SEVERITY_ORDER: Record<FatigueStatus, number> = {
  KRITIS: 0,
  WASPADA: 1,
  DATA_TIDAK_VALID: 2,
  NORMAL: 3,
};

function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function FleetList({
  vehicles,
  selectedVehicleId,
  filter,
  onFilterChange,
  onSelectVehicle,
}: FleetListProps) {
  const sorted = [...vehicles].sort((a, b) => {
    const diff = SEVERITY_ORDER[a.status] - SEVERITY_ORDER[b.status];
    if (diff !== 0) return diff;
    return b.fatigueIndex - a.fatigueIndex;
  });

  const visible =
    filter === 'ALL' ? sorted : sorted.filter((item) => item.status === filter);

  return (
    <section className="fleet-section" aria-label="Daftar unit armada">
      <div className="fleet-section-head">
        <h2 className="panel-title">Armada ({vehicles.length})</h2>

        <div className="filter-row" role="group" aria-label="Filter status unit">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="filter-btn"
              aria-pressed={filter === opt.id}
              onClick={() => onFilterChange(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="state-box" style={{ padding: '1rem' }}>
          <p className="muted-text" style={{ margin: 0 }}>
            Tidak ada unit dengan filter status yang dipilih.
          </p>
          {filter !== 'ALL' && (
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => onFilterChange('ALL')}
            >
              Tampilkan Semua Unit
            </button>
          )}
        </div>
      ) : (
        <div className="fleet-grid">
          {visible.map((unit, idx) => {
            const isSelected = unit.vehicleId === selectedVehicleId;
            const ikPct = Math.max(0, Math.min(100, unit.fatigueIndex * 100));
            return (
              <motion.button
                key={unit.vehicleId}
                type="button"
                className="vehicle-card"
                data-status={unit.status}
                aria-current={isSelected ? 'true' : undefined}
                onClick={() => onSelectVehicle(unit.vehicleId)}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                whileTap={{ scaleX: 0.98, scaleY: 0.94 }}
                whileHover={{ y: -2 }}
                transition={{
                  type: 'spring',
                  stiffness: 320,
                  damping: 28,
                  delay: Math.min(idx, 5) * 0.055,
                }}
              >
                <div className="vc-top">
                  <div>
                    <div className="vc-id mono">{unit.vehicleId}</div>
                    <div className="vc-driver">{unit.driverName}</div>
                  </div>
                  <StatusBadge status={unit.status} />
                </div>

                <div className="vc-sub">{unit.plateNumber.replace(' (Simulasi)', '')}</div>

                <div className="vc-metrics">
                  <div className="vc-metric">
                    <span className="vc-num">{unit.fatigueIndex.toFixed(2)}</span>
                    <span className="vc-lab">Indeks</span>
                  </div>
                  <div className="vc-metric">
                    <span className="vc-num">
                      {unit.spo2Pct !== null ? `${unit.spo2Pct.toFixed(0)}%` : '--'}
                    </span>
                    <span className="vc-lab">SpO2</span>
                  </div>
                  <div className="vc-metric">
                    <span className="vc-num">
                      {unit.hrBpm !== null ? unit.hrBpm.toFixed(0) : '--'}
                    </span>
                    <span className="vc-lab">HR bpm</span>
                  </div>
                </div>

                <div className="vc-ikbar" aria-hidden="true">
                  <span
                    className="vc-ikbar-fill"
                    data-status={unit.status}
                    style={{ width: `${ikPct}%` }}
                  />
                </div>

                <div className="vc-foot">
                  <span>{formatHapticLabel(unit.hapticMode)}</span>
                  <span className="mono">{formatTimeShort(unit.timestamp)}</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </section>
  );
}
