import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { homeForRole } from '../lib/navigation';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { tr } from '../lib/tr';

export default function NotFound({ inPortal = false }: { inPortal?: boolean }) {
  useDocumentTitle('Page not found');
  const navigate = useNavigate();
  const { user } = useApp();
  const Container = inPortal ? 'section' : 'main';
  const home = user ? homeForRole(user.role) : '/';

  return (
    <Container className={`relative flex ${inPortal ? 'min-h-[65svh] rounded-2xl' : 'min-h-screen'} flex-col items-center justify-center overflow-hidden paper px-5 py-12 text-center`}>

      <Link to="/" className="focus-ring relative rounded-xl">
        <Logo showTagline /><span className="sr-only">{' '}{tr('home')}</span>
      </Link>

      <p className="relative mt-10 font-display text-[96px] font-semibold leading-none tracking-tight text-brand-300 dark:text-brand-400 sm:text-[132px]" aria-hidden="true">404</p>
      <span className="relative -mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-card dark:bg-slate-900">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="relative mt-5 font-display text-2xl font-semibold tracking-tight text-navy-900 dark:text-white sm:text-3xl">{tr('Page not found')}</h1>
      <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-300">{tr('The page you’re looking for doesn’t exist, was moved, or is still enrolled somewhere else. Let’s get you back to learning.')}</p>
      <div className="relative mt-7 flex flex-col gap-2 sm:flex-row">
        <Button icon={Home} onClick={() => navigate(home)}>
          {user ? tr('Go to dashboard') : tr('Back to home')}
        </Button>
        {window.history.state?.idx > 0 && (
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>{tr('Go back')}</Button>
        )}
      </div>
    </Container>
  );
}
