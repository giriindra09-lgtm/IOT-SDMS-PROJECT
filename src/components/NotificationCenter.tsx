import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AlarmEvent } from '../types/telemetry';
import { BellIcon, StatusShapeIcon } from './Icons';

function formatTimeDisplay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--.--.--';
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

interface NotificationCenterProps {
  alarms: AlarmEvent[];
  onFocusVehicle: (vehicleId: string) => void;
  onOpenLog: () => void;
}

interface VisibleToast {
  alarm: AlarmEvent;
  leaving: boolean;
}

const MAX_VISIBLE_TOASTS = 3;

function ToastItem({
  toast,
  onDismiss,
  onFocus,
}: {
  toast: VisibleToast;
  onDismiss: (id: string) => void;
  onFocus: (vehicleId: string) => void;
}) {
  const { alarm } = toast;
  const [dragX, setDragX] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const dragRef = useRef<{ startX: number; moved: boolean } | null>(null);

  useEffect(() => {
    if (paused || toast.leaving) return;
    const ms = alarm.severity === 'KRITIS' ? 6000 : 5000;
    const timer = window.setTimeout(() => onDismiss(alarm.id), ms);
    return () => window.clearTimeout(timer);
  }, [paused, toast.leaving, alarm.id, alarm.severity, onDismiss]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = { startX: e.clientX, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 6) drag.moved = true;
    setDragX(Math.max(0, dx));
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag && dragX !== null && dragX > 90) {
      onDismiss(alarm.id);
    } else if (drag && !drag.moved) {
      onFocus(alarm.vehicleId);
      onDismiss(alarm.id);
    }
    setDragX(null);
  };

  const style: React.CSSProperties =
    dragX !== null
      ? { transform: `translateX(${dragX}px)`, opacity: Math.max(0.25, 1 - dragX / 260) }
      : {};

  return (
    <div
      className={`toast${toast.leaving ? ' leaving' : ''}`}
      data-severity={alarm.severity}
      role="alert"
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragX(null);
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="toast-icon">
        <StatusShapeIcon status={alarm.severity} size={17} />
      </span>
      <div className="toast-body">
        <p className="toast-title">
          {alarm.severity === 'KRITIS' ? 'Peringatan Kritis' : 'Peringatan Waspada'} —{' '}
          {alarm.vehicleId}
        </p>
        <p className="toast-text">{alarm.triggerReason}</p>
        <p className="toast-meta">
          {alarm.driverName} • {formatTimeDisplay(alarm.triggeredAt)}
        </p>
      </div>
      <button
        type="button"
        className="toast-close"
        aria-label="Tutup notifikasi"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onDismiss(alarm.id);
        }}
      >
        ×
      </button>
    </div>
  );
}

export function NotificationCenter({ alarms, onFocusVehicle, onOpenLog }: NotificationCenterProps) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [queue, setQueue] = useState<AlarmEvent[]>([]);
  const [visible, setVisible] = useState<VisibleToast[]>([]);
  const seenRef = useRef<Set<string> | null>(null);

  // Alarm yang sudah ada saat komponen pertama tampil tidak dimunculkan sebagai toast.
  useEffect(() => {
    if (seenRef.current === null) {
      seenRef.current = new Set(alarms.map((a) => a.id));
      return;
    }
    const fresh = alarms.filter((a) => !seenRef.current!.has(a.id));
    if (fresh.length === 0) return;
    for (const a of fresh) seenRef.current.add(a.id);
    // Alarm KRITIS ditangani banner melayang; toast kecil khusus WASPADA.
    const toastable = fresh.filter((a) => a.severity === 'WASPADA');
    if (toastable.length > 0) {
      setQueue((prev) => [...prev, ...toastable.reverse()]);
    }
  }, [alarms]);

  // Promosikan antrean menjadi toast yang terlihat (maks. 3 sekaligus).
  useEffect(() => {
    if (visible.length >= MAX_VISIBLE_TOASTS || queue.length === 0) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    setVisible((prev) => [...prev, { alarm: next, leaving: false }]);
  }, [queue, visible.length]);

  const dismissToast = (id: string) => {
    setVisible((prev) => prev.map((t) => (t.alarm.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setVisible((prev) => prev.filter((t) => t.alarm.id !== id));
    }, 260);
  };

  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanelOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen]);

  const unacknowledgedCount = alarms.filter((a) => !a.acknowledged).length;
  const recent = alarms.slice(0, 12);

  return (
    <>
      <button
        type="button"
        className="notif-bell"
        aria-label={`Notifikasi peringatan${unacknowledgedCount > 0 ? `, ${unacknowledgedCount} belum ditangani` : ''}`}
        aria-expanded={panelOpen}
        onClick={() => {
          if (!panelOpen) {
            // Toast yang sedang melayang masuk ke daftar panel; bersihkan tumpukannya.
            setVisible([]);
            setQueue([]);
          }
          setPanelOpen((prev) => !prev);
        }}
      >
        <BellIcon size={19} />
        {unacknowledgedCount > 0 && (
          <motion.span
            key={unacknowledgedCount}
            className="notif-badge"
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 16 }}
          >
            {unacknowledgedCount > 99 ? '99+' : unacknowledgedCount}
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {panelOpen && (
          <>
            <motion.div
              className="notif-backdrop"
              onClick={() => setPanelOpen(false)}
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            />
            <motion.section
              className="notif-panel"
              aria-label="Daftar notifikasi peringatan"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            >
            <header className="notif-panel-head">
              <h3>Notifikasi Peringatan</h3>
              <span className="muted-text">
                {unacknowledgedCount > 0 ? `${unacknowledgedCount} belum ditangani` : 'Semua ditangani'}
              </span>
            </header>
            <div className="notif-list">
              {recent.length === 0 ? (
                <p className="notif-empty">Belum ada peringatan.</p>
              ) : (
                recent.map((alarm) => (
                  <button
                    key={alarm.id}
                    type="button"
                    className="notif-item"
                    data-severity={alarm.severity}
                    data-unacked={alarm.acknowledged ? 'false' : 'true'}
                    onClick={() => {
                      onFocusVehicle(alarm.vehicleId);
                      setPanelOpen(false);
                    }}
                  >
                    <span className="toast-icon">
                      <StatusShapeIcon status={alarm.severity} size={16} />
                    </span>
                    <span className="notif-item-body">
                      <span className="notif-item-title">
                        {alarm.vehicleId} ({alarm.driverName})
                      </span>
                      <span className="notif-item-text">{alarm.triggerReason}</span>
                      <span className="notif-item-meta">
                        {formatTimeDisplay(alarm.triggeredAt)} •{' '}
                        {alarm.acknowledged ? 'Sudah ditangani' : 'Belum ditangani'}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
            <footer className="notif-panel-foot">
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  onOpenLog();
                  setPanelOpen(false);
                }}
              >
                Buka Log Alarm Lengkap
              </button>
            </footer>
            </motion.section>
          </>
        )}
      </AnimatePresence>

      <div className="toast-stack" aria-live="polite">
        {visible.map((toast) => (
          <ToastItem
            key={toast.alarm.id}
            toast={toast}
            onDismiss={dismissToast}
            onFocus={onFocusVehicle}
          />
        ))}
      </div>
    </>
  );
}
