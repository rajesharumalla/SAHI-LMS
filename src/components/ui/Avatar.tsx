import { AVATAR_COLORS, cn, getInitials } from '../../lib/utils';

const sizes = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-24 w-24 text-3xl',
};

export interface AvatarProps {
  name: string;
  color?: string;
  size?: keyof typeof sizes;
  className?: string;
  ring?: boolean;
}

/** Initials avatar with deterministic palette colours. */
export function Avatar({ name, color = 'indigo', size = 'md', className, ring = false }: AvatarProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-wide',
        AVATAR_COLORS[color] ?? AVATAR_COLORS.indigo,
        sizes[size],
        ring && 'ring-2 ring-white dark:ring-slate-900',
        className,
      )}
      aria-hidden="true"
      title={name}
    >
      {getInitials(name)}
    </span>
  );
}
