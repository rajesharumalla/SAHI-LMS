import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { validateNewPassword } from '../lib/password';
import { changePassword } from '../services/authService';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field, Input } from '../components/ui/Input';
import { Logo } from '../components/ui/Logo';
import { useOpening } from '../hooks/useOpening';
import { tr } from '../lib/tr';

export default function ChangeStarterPassword() {
  const page = useOpening<HTMLElement>();
  useDocumentTitle('Change password');
  const { user, refreshUser, logout, toast } = useApp();
  const location = useLocation();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'current' | 'password' | 'confirmation' | 'form', string>>>({});
  const [saving, setSaving] = useState(false);

  const role = user?.role === 'teacher' ? 'teacher' : 'student';
  const home = `/${role}`;
  const from: unknown = location.state?.from;
  const path = typeof from === 'string' ? from.split(/[?#]/, 1)[0] : '';
  const destination = typeof from === 'string' && path !== `${home}/change-password`
    && (path === home || path.startsWith(`${home}/`)) ? from : home;

  if (!user) return <Navigate replace to="/login" />;
  if (!user.passwordIsDefault) return <Navigate replace to={destination} />;
  const linkedId = user.linkedId;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const nextErrors = {
      current: current ? undefined : 'Enter your starter password.',
      password: validateNewPassword(password, current) ?? undefined,
      confirmation: confirmation && confirmation === password ? undefined : 'Confirm your new password.',
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    setSaving(true);
    try {
      await changePassword(role, linkedId, current, password);
      refreshUser({ passwordIsDefault: false });
      toast(tr('Password updated'));
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Couldn’t change your password.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main ref={page} className="relative isolate grid min-h-svh place-items-center px-4 py-8">
      <div className="hero-grid hero-grid-center" aria-hidden="true" />
      <Card data-open="0" className="w-full max-w-md p-6 sm:p-8">
        <Logo tagline="always" />
        <div className="mt-6 flex items-center gap-3">
          <span className="tone-middle flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"><KeyRound className="h-5 w-5" aria-hidden="true" /></span>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-ink">{tr('Set your personal password')}</h1>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{tr('Change your starter password to continue to your {0} portal.', tr(role))}</p>
        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {errors.form && <p role="alert" className="text-sm font-medium text-rose-700 dark:text-rose-300">{tr(errors.form)}</p>}
          <Field label={tr('Starter password')} htmlFor="starter-password" error={errors.current && tr(errors.current)} required>
            <Input id="starter-password" type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} error={Boolean(errors.current)} />
          </Field>
          <Field label={tr('New password')} htmlFor="personal-password" hint={tr('Use at least 8 characters, including a letter and a number.')} error={errors.password && tr(errors.password)} required>
            <Input id="personal-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} error={Boolean(errors.password)} />
          </Field>
          <Field label={tr('Confirm new password')} htmlFor="confirm-personal-password" error={errors.confirmation && tr(errors.confirmation)} required>
            <Input id="confirm-personal-password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} error={Boolean(errors.confirmation)} />
          </Field>
          <Button type="submit" fullWidth loading={saving}>{tr('Save and continue')}</Button>
          <Link to={`/login?role=${role}`} replace onClick={logout} className="focus-ring block rounded text-center text-sm font-medium text-brand-700 dark:text-brand-300">{tr('Sign out')}</Link>
        </form>
      </Card>
    </main>
  );
}
