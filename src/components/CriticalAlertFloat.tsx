import { useRef, useState } from 'react';
import type { AlarmEvent } from '../types/telemetry';
import { CriticalBanner } from './CriticalBanner';

interface CriticalAlertFloatProps {
  criticalAlarms: AlarmEvent[];
  onFocusVehicle: (vehicleId: string) => void;
  onOpenAlarmModal: (alarm: AlarmEvent) => void;
}

/**
 * Banner kritis versi melayang: desain sama persis dengan CriticalBanner,
 * tetapi tampil sebagai lapisan di atas konten dan bisa digeser ke kanan
 * (dengan transisi memudar) untuk disembunyikan. Alarmnya sendiri tetap
 * tercatat di lonceng notifikasi & Log Alarm untuk ditindaklanjuti.
 * Banner muncul lagi bila ada alarm kritis baru.
 */
export function CriticalAlertFloat({
  criticalAlarms,
  onFocusVehicle,
  onOpenAlarmModal,
}: CriticalAlertFloatProps) {
  const [dismissedSignature, setDismissedSignature] = useState<string | null>(null);
  const [dragX, setDragX] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const dragRef = useRef<{ startX: number } | null>(null);

  if (criticalAlarms.length === 0) return null;

  const signature = `${criticalAlarms[0].id}:${criticalAlarms.length}`;
  if (!leaving && dismissedSignature === signature) return null;

  const dismiss = () => {
    setLeaving(true);
    window.setTimeout(() => {
      setDismissedSignature(signature);
      setLeaving(false);
      setDragX(null);
    }, 250);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { startX: e.clientX };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setDragX(Math.max(0, e.clientX - dragRef.current.startX));
  };

  const handlePointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (dragX !== null && dragX > 110) {
      dismiss();
    } else {
      setDragX(null);
    }
  };

  const style: React.CSSProperties =
    !leaving && dragX !== null
      ? { transform: `translateX(${dragX}px)`, opacity: Math.max(0.2, 1 - dragX / 420) }
      : {};

  return (
    <div
      className={`crit-float${leaving ? ' leaving' : ''}`}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragX(null);
      }}
    >
      <CriticalBanner
        criticalAlarms={criticalAlarms}
        onFocusVehicle={onFocusVehicle}
        onOpenAlarmModal={onOpenAlarmModal}
      />
    </div>
  );
}
