import { motion } from 'framer-motion';
import { ChartNoAxesColumn, ChevronsUpDown, FileText, History, House, LogOut, Menu as MenuIcon, Moon, Plus, Settings, Sun, Target, X } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Logo } from '@/components/Logo';
import { LinkButton, Menu, Skeleton, menuItemClass } from '@/components/ui';
import { useAuth, useUser } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useMeta } from '@/hooks';
import { cx } from '@/utils/labels';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: House },
  { to: '/interviews', label: 'Interviews', icon: History },
  { to: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
  { to: '/jobs', label: 'Job descriptions', icon: Target },
  { to: '/resumes', label: 'Resumes', icon: FileText },
];

function Sidebar() {
  const user = useUser();
  const { signOut } = useAuth();
  const { theme, setChoice } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col p-3">
      <Link to="/dashboard" className="mb-5 self-start rounded-md px-2.5 pt-3 pb-1" aria-label="InterviewIQ dashboard">
        <Logo />
      </Link>
      <LinkButton to="/interviews/new" className="mb-5 w-full">
        <Plus className="size-4" aria-hidden />
        New interview
      </LinkButton>
      <nav aria-label="Main" className="space-y-0.5">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cx('flex items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors', isActive ? 'bg-[color-mix(in_srgb,var(--fg)_9%,transparent)] font-medium text-fg' : 'text-mute hover:bg-[color-mix(in_srgb,var(--fg)_5%,transparent)] hover:text-fg')
            }
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <Menu
        label="Account menu"
        className="bottom-full left-0 mb-1 w-full"
        triggerClass="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-[color-mix(in_srgb,var(--fg)_5%,transparent)]"
        trigger={
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{user.name}</span>
              <span className="block truncate text-[0.8125rem] text-mute">{user.email}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-mute" aria-hidden />
          </>
        }
      >
        {(close) => (
          <>
            <button role="menuitem" className={menuItemClass} onClick={() => (close(), navigate('/settings'))}>
              <Settings className="size-4 text-mute" /> Settings
            </button>
            <button role="menuitem" className={menuItemClass} onClick={() => setChoice(theme === 'dark' ? 'light' : 'dark')}>
              {theme === 'dark' ? <Sun className="size-4 text-mute" /> : <Moon className="size-4 text-mute" />} {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            <button role="menuitem" className={menuItemClass} onClick={() => signOut().then(() => navigate('/'), toast.error)}>
              <LogOut className="size-4 text-mute" /> Log out
            </button>
          </>
        )}
      </Menu>
    </div>
  );
}

function DemoBar() {
  const meta = useMeta();
  if (!meta || meta.ai.configured) return null;
  return (
    <div role="note" className="border-b border-line bg-warn-soft px-5 py-2 text-[0.8125rem] text-warn sm:px-8">
      Demo mode: no AI key is set up, so interview feedback is sample text. Set <code>GEMINI_API_KEY</code> or <code>GROQ_API_KEY</code> on the server for real evaluation.
    </div>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();
  // Remembering where the drawer was opened closes it on navigation.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (next: boolean) => setOpenAt(next ? pathname : null);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) drawer.current?.showModal();
    else drawer.current?.close();
  }, [open]);

  return (
    <div className="min-h-screen lg:pl-60">
      <a href="#main" className="sr-only z-50 rounded-md bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-line bg-panel lg:block [&>div>div:last-child]:mt-auto">
        <Sidebar />
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg px-4 lg:hidden">
        <Link to="/dashboard" aria-label="InterviewIQ dashboard">
          <Logo />
        </Link>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-md p-2">
          <MenuIcon className="size-5" />
        </button>
      </header>
      <dialog
        ref={drawer}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        className="m-0 h-dvh max-h-none w-72 border-r border-line bg-panel p-0 text-fg lg:hidden [&>div>div:last-child]:mt-auto"
      >
        <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute top-5 right-3 rounded-md p-2 text-mute">
          <X className="size-5" />
        </button>
        {open && <Sidebar />}
      </dialog>
      <DemoBar />
      <main id="main" className="mx-auto max-w-[76rem] px-4 py-8 sm:px-8 lg:py-11">
        <Suspense fallback={<PageSkeleton />}>
          <motion.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
            <Outlet />
          </motion.div>
        </Suspense>
      </main>
    </div>
  );
}
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <Skeleton className="mt-9 h-24" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
