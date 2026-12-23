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

export default function ChangeStarterPassword() {
  useDocumentTitle('Change password');
  const { user, refreshUser, logout, toast } = useApp();
  const location = useLocation();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'current' | 'password' | 'confirmation' | 'form', string>>>({});
  const [saving, setSaving] = useState(false);

  const from: unknown = location.state?.from;
  const path = typeof from === 'string' ? from.split(/[?#]/, 1)[0] : '';
  const destination = typeof from === 'string' && path !== '/student/change-password'
    && (path === '/student' || path.startsWith('/student/')) ? from : '/student';

  if (!user) return <Navigate replace to="/login?role=student" />;
  if (!user.passwordIsDefault) return <Navigate replace to={destination} />;
  const studentId = user.linkedId;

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
      await changePassword('student', studentId, current, password);
      refreshUser({ passwordIsDefault: false });
      toast('Password updated');
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Couldn’t change your password.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-svh place-items-center px-4 py-8">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <Logo />
        <div className="mt-6 flex items-center gap-3">
          <KeyRound className="h-6 w-6 text-brand-700 dark:text-brand-300" aria-hidden="true" />
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Set your personal password</h1>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Change your starter password to continue to your student portal.</p>
        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {errors.form && <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{errors.form}</p>}
          <Field label="Starter password" htmlFor="starter-password" error={errors.current} required>
            <Input id="starter-password" type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} error={Boolean(errors.current)} />
          </Field>
          <Field label="New password" htmlFor="personal-password" hint="Use at least 8 characters, including a letter and a number." error={errors.password} required>
            <Input id="personal-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} error={Boolean(errors.password)} />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm-personal-password" error={errors.confirmation} required>
            <Input id="confirm-personal-password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} error={Boolean(errors.confirmation)} />
          </Field>
          <Button type="submit" fullWidth loading={saving}>Save and continue</Button>
          <Link to="/login?role=student" replace onClick={logout} className="focus-ring block rounded text-center text-sm font-semibold text-brand-700 dark:text-brand-300">Sign out</Link>
        </form>
      </Card>
    </main>
  );
}
