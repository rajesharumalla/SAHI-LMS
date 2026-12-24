import { useReducedMotion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { tr, useLanguage } from '../../lib/tr';
import { Button } from '../ui/Button';

/** Plays a flow chart animation again. Left out when the device asks for less motion, as there is nothing to replay. */
export function ReplayButton({ onClick }: { onClick: () => void }) {
  useLanguage();
  if (useReducedMotion()) return null;
  return <Button size="xs" variant="outline" icon={RotateCcw} onClick={onClick}>{tr('Replay')}</Button>;
}
