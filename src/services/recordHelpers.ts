import type { ActivityLog, MockDatabase } from '../types';
import { getAcademicYear, toISODate } from '../lib/utils';

export const ACADEMIC_YEAR = getAcademicYear();

/** Today plus or minus a number of days, as YYYY-MM-DD. */
export function dateOnlyOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addActivity(
  db: Pick<MockDatabase, 'activities'>,
  activity: Omit<ActivityLog, 'id'>,
): ActivityLog {
  const log: ActivityLog = { ...activity, id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
  db.activities.unshift(log);
  return log;
}
