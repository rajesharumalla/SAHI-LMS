import { useEffect, useState } from 'react';

/** The current time, refreshed when the minute changes. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const check = () => setNow((prev) => {
      const next = new Date();
      return Math.floor(next.getTime() / 60000) === Math.floor(prev.getTime() / 60000) ? prev : next;
    });
    const timer = window.setInterval(check, 5000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  return now;
}
