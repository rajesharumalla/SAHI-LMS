import { Children, cloneElement, forwardRef, isValidElement, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tr } from '../../lib/tr';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  leadingIcon?: React.ComponentType<{ className?: string }>;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, error, leadingIcon: LeadingIcon, ...rest }, ref,
) {
  return (
    <div className="relative min-w-0">
      {LeadingIcon && (
        <LeadingIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" aria-hidden="true" />
      )}
      <input
        ref={ref}
        aria-invalid={error || undefined}
        className={cn('input-base', LeadingIcon && 'pl-10', error && 'input-error', className)}
        {...rest}
      />
    </div>
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }>(function Select(
  { className, error, children, ...rest }, ref,
) {
  return (
    <select ref={ref} aria-invalid={error || undefined} className={cn('input-base cursor-pointer pr-8', error && 'input-error', className)} {...rest}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }>(function Textarea(
  { className, error, rows = 3, ...rest }, ref,
) {
  return <textarea ref={ref} rows={rows} aria-invalid={error || undefined} className={cn('input-base resize-y leading-relaxed', error && 'input-error', className)} {...rest} />;
});

/** Label + control + validation message, wired with ARIA. */
export function Field({
  label, htmlFor, error, hint, required, children, className,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const messageId = htmlFor && (error ? `${htmlFor}-error` : hint ? `${htmlFor}-hint` : undefined);
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="label-base">
        {label} {required && <span className="text-rose-700 dark:text-rose-300" aria-hidden="true">*</span>}
      </label>
      {Children.map(children, (child) => {
        if (!htmlFor || !isValidElement<{ id?: string; 'aria-describedby'?: string; 'aria-required'?: boolean }>(child) || child.props.id !== htmlFor) return child;
        return cloneElement(child, {
          'aria-describedby': [child.props['aria-describedby'], messageId].filter(Boolean).join(' ') || undefined,
          'aria-required': required || child.props['aria-required'],
        });
      })}
      {error ? (
        <p id={messageId} role="alert" className="mt-1.5 flex items-start gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {tr(error)}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{hint}</p>
      ) : null}
    </div>
  );
}
