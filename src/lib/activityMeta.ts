import {
  Award, BookOpen, BookPlus, CalendarOff, ClipboardCheck, GraduationCap, Library, Megaphone,
  MessageSquare, PlayCircle, Send, UserCog, UserPlus, Wallet, type LucideIcon,
} from 'lucide-react';
import type { ActivityType } from '../types';

export const ACTIVITY_META: Record<ActivityType, { icon: LucideIcon; tile: string; label: string }> = {
  submission: { icon: Send, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300', label: 'Submission' },
  grade: { icon: Award, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', label: 'Grade' },
  announcement: { icon: Megaphone, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300', label: 'Announcement' },
  payment: { icon: Wallet, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', label: 'Payment' },
  enrollment: { icon: BookOpen, tile: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300', label: 'Enrollment' },
  lesson: { icon: PlayCircle, tile: 'bg-orange-50 text-saffron-600 dark:bg-orange-500/15 dark:text-orange-300', label: 'Lesson' },
  exam: { icon: GraduationCap, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300', label: 'Exam' },
  discussion: { icon: MessageSquare, tile: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300', label: 'Discussion' },
  student: { icon: UserPlus, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300', label: 'Student' },
  teacher: { icon: UserCog, tile: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300', label: 'Faculty' },
  course: { icon: BookPlus, tile: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300', label: 'Course' },
  leave: { icon: CalendarOff, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', label: 'Leave' },
  library: { icon: Library, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300', label: 'Library' },
};
