import { AlertCircle, CheckCircle2, Clock, FileCheck2, type LucideIcon } from 'lucide-react';
import type { AssignmentStatus } from '../types';
import type { BadgeVariant } from '../components/ui/Badge';

export const ASSIGNMENT_STATUS_META: Record<AssignmentStatus, { label: string; variant: BadgeVariant; icon: LucideIcon; columnTone: string; bar: string; soft: string }> = {
  pending: {
    label: 'Pending', variant: 'amber', icon: Clock,
    columnTone: 'text-amber-700 dark:text-amber-300', bar: 'bg-amber-400',
    soft: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  submitted: {
    label: 'Submitted', variant: 'sky', icon: FileCheck2,
    columnTone: 'text-sky-700 dark:text-sky-300', bar: 'bg-sky-400',
    soft: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  graded: {
    label: 'Graded', variant: 'emerald', icon: CheckCircle2,
    columnTone: 'text-emerald-700 dark:text-emerald-300', bar: 'bg-emerald-400',
    soft: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  overdue: {
    label: 'Overdue', variant: 'rose', icon: AlertCircle,
    columnTone: 'text-rose-700 dark:text-rose-300', bar: 'bg-rose-400',
    soft: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
};

export const ASSIGNMENT_COLUMNS: AssignmentStatus[] = ['pending', 'submitted', 'graded', 'overdue'];

export function gradeLetter(percentage: number): string {
  if (percentage >= 91) return 'A1';
  if (percentage >= 81) return 'A2';
  if (percentage >= 71) return 'B1';
  if (percentage >= 61) return 'B2';
  if (percentage >= 51) return 'C1';
  if (percentage >= 41) return 'C2';
  if (percentage >= 33) return 'D';
  return 'E';
}
