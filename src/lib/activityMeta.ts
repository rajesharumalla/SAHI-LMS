import {
  Award, BookOpen, BookPlus, CalendarOff, ClipboardCheck, GraduationCap, Library, Megaphone,
  MessageSquare, PlayCircle, Send, UserCog, UserPlus, Wallet, type LucideIcon,
} from 'lucide-react';
import type { ActivityType } from '../types';

export const ACTIVITY_META: Record<ActivityType, { icon: LucideIcon; tile: string; label: string }> = {
  submission: { icon: Send, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Submission' },
  grade: { icon: Award, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Grade' },
  announcement: { icon: Megaphone, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Announcement' },
  payment: { icon: Wallet, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Payment' },
  enrollment: { icon: BookOpen, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Enrollment' },
  lesson: { icon: PlayCircle, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Lesson' },
  exam: { icon: GraduationCap, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Exam' },
  discussion: { icon: MessageSquare, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Discussion' },
  student: { icon: UserPlus, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Student' },
  teacher: { icon: UserCog, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Faculty' },
  course: { icon: BookPlus, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Course' },
  leave: { icon: CalendarOff, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Leave' },
  library: { icon: Library, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Library' },
};
