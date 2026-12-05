import { useEffect, useState } from 'react';

const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export interface ClockSnapshot {
  hours: string;
  minutes: string;
  seconds: string;
  period: string | null;
  dateLabel: string;
}

function formatClock(now: Date, format24h: boolean): ClockSnapshot {
  const rawHours = now.getHours();
  const displayHours = format24h ? rawHours : rawHours % 12 || 12;
  const period = format24h ? null : rawHours >= 12 ? 'PM' : 'AM';
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const weekday = WEEKDAYS_ZH[now.getDay()] ?? '';

  return {
    hours: String(displayHours).padStart(2, '0'),
    minutes: String(now.getMinutes()).padStart(2, '0'),
    seconds: String(now.getSeconds()).padStart(2, '0'),
    period,
    dateLabel: `${month}.${day} · ${weekday}`,
  };
}

/**
 * Drift-corrected live clock hook that ticks every second when seconds are visible,
 * or aligns cleanly to minute boundaries when seconds are hidden.
 */
export function useClock(enabled: boolean, showSeconds: boolean, format24h = true): ClockSnapshot {
  const [snapshot, setSnapshot] = useState<ClockSnapshot>(() => formatClock(new Date(), format24h));

  useEffect(() => {
    if (!enabled) return;

    let timerId: number | undefined;

    const tick = () => {
      const now = new Date();
      setSnapshot(formatClock(now, format24h));
      const delay = showSeconds
        ? 1000 - now.getMilliseconds() + 12
        : (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 20;
      timerId = window.setTimeout(tick, Math.max(50, delay));
    };

    tick();

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
    };
  }, [enabled, showSeconds, format24h]);

  return snapshot;
}
