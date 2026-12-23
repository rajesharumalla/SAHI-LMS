import {
  CalendarDays, ClipboardCheck, Megaphone, PartyPopper, Sparkles, Trophy, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import type { BadgeVariant } from '../components/ui/Badge';
import type { EventType, NoticeCategory } from '../types';

export const NOTICE_CATEGORY_META: Record<NoticeCategory, { label: string; tone: BadgeVariant; icon: LucideIcon; tile: string }> = {
  exam: { label: 'Examination', tone: 'indigo', icon: ClipboardCheck, tile: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
  event: { label: 'Event', tone: 'violet', icon: CalendarDays, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300' },
  holiday: { label: 'Holiday', tone: 'emerald', icon: PartyPopper, tile: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  general: { label: 'General', tone: 'sky', icon: Megaphone, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
  fee: { label: 'Fee', tone: 'amber', icon: Wallet, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' },
};

export const AUDIENCE_LABEL: Record<string, string> = {
  all: 'Everyone',
  students: 'Students',
  teachers: 'Teachers',
  parents: 'Parents',
};

export const EVENT_TYPE_META: Record<EventType, { label: string; tone: BadgeVariant; chip: string; dot: string }> = {
  exam: { label: 'Exam', tone: 'indigo', chip: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200', dot: 'bg-indigo-500' },
  holiday: { label: 'Holiday', tone: 'emerald', chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200', dot: 'bg-emerald-500' },
  cultural: { label: 'Cultural', tone: 'violet', chip: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200', dot: 'bg-violet-500' },
  sports: { label: 'Sports', tone: 'amber', chip: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200', dot: 'bg-amber-500' },
  meeting: { label: 'Meeting', tone: 'sky', chip: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200', dot: 'bg-sky-500' },
};

export const SPORTS_ICON = Trophy;
export const CULTURAL_ICON = Sparkles;
export const GROUP_ICON = Users;
