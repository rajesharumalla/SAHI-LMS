import { useEffect, useState } from 'react';

export interface CountdownValue {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isPast: boolean;
  /** Short human text like "2d 8h left" or "Overdue by 2d 5h". */
  short: string;
  /** "2d 8h" */
  compact: string;
}

function compute(target: string | number | Date): CountdownValue {
  const targetMs = new Date(target).getTime();
  const diff = targetMs - Date.now();
  const isPast = diff <= 0;
  const abs = Math.abs(diff);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const minutes = Math.floor((abs % 3600000) / 60000);
  const seconds = Math.floor((abs % 60000) / 1000);
  const compact = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m ${seconds}s`;
  const short = isPast
    ? (diff === 0 ? 'Deadline reached' : `Overdue by ${compact}`)
    : `${compact} left`;
  return { days, hours, minutes, seconds, totalMs: diff, isPast, short, compact };
}

/** Live countdown to a deadline, ticking every second. */
export function useCountdown(target: string | number | Date): CountdownValue {
  const [value, setValue] = useState<CountdownValue>(() => compute(target));

  useEffect(() => {
    setValue(compute(target));
    const id = window.setInterval(() => setValue(compute(target)), 1000);
    return () => window.clearInterval(id);
  }, [target]);

  return value;
}
