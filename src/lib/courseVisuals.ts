import {
  Atom, BookOpen, Code2, Dna, FlaskConical, Landmark, Network, Sigma, type LucideIcon,
} from 'lucide-react';
import type { CourseIcon } from '../types';

/** Maps the mock course `icon` key to a Lucide icon component. */
export const COURSE_ICONS: Record<CourseIcon, LucideIcon> = {
  network: Network,
  atom: Atom,
  sigma: Sigma,
  flask: FlaskConical,
  book: BookOpen,
  code: Code2,
  landmark: Landmark,
  dna: Dna,
};

export function courseIconFor(key: string): LucideIcon {
  return COURSE_ICONS[key as CourseIcon] ?? BookOpen;
}
