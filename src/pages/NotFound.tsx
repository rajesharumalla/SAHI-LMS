import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { homeForRole } from '../lib/navigation';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFound({ inPortal = false }: { inPortal?: boolean }) {
  useDocumentTitle('Page not found');
  const navigate = useNavigate();
  const { user } = useApp();
  const Container = inPortal ? 'section' : 'main';
  const home = user ? homeForRole(user.role) : '/';

  return (
    <Container className={`relative flex ${inPortal ? 'min-h-[65svh] rounded-3xl' : 'min-h-screen'} flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#f4f6fc] via-white to-orange-50 px-5 py-12 text-center dark:from-[#070b18] dark:via-[#0b1226] dark:to-[#1b1206]`}>
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand-300/30 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-saffron-300/30 blur-3xl" aria-hidden="true" />

      <Link to="/" className="focus-ring relative rounded-xl" aria-label="SAHI LMS home">
        <Logo showTagline />
      </Link>

      <p className="relative mt-10 font-display text-[96px] font-extrabold leading-none tracking-tight text-gradient sm:text-[132px]" aria-hidden="true">404</p>
      <span className="relative -mt-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-card dark:bg-slate-900">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="relative mt-5 font-display text-2xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-3xl">This page has bunked the class!</h1>
      <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        The page you’re looking for doesn’t exist, was moved, or is still enrolled somewhere else. Let’s get you back to learning.
      </p>
      <div className="relative mt-7 flex flex-col gap-2.5 sm:flex-row">
        <Button icon={Home} onClick={() => navigate(home)}>
          {user ? 'Go to dashboard' : 'Back to home'}
        </Button>
        {window.history.state?.idx > 0 && (
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>Go back</Button>
        )}
      </div>
    </Container>
  );
}
