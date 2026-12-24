import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemeChoice = 'dark' | 'light' | 'system';
const ThemeContext = createContext<{ choice: ThemeChoice; theme: 'dark' | 'light'; setChoice: (c: ThemeChoice) => void } | null>(null);
const query = () => window.matchMedia('(prefers-color-scheme: light)');

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<ThemeChoice>(() => (localStorage.getItem('iq:theme') as ThemeChoice | null) ?? 'dark');
  const [systemLight, setSystemLight] = useState(() => query().matches);
  useEffect(() => {
    const media = query();
    const update = () => setSystemLight(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const theme = choice === 'system' ? (systemLight ? 'light' : 'dark') : choice;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('iq:theme', choice);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#F7F8FB' : '#0B0D12');
  }, [theme, choice]);
  const value = useMemo(() => ({ choice, theme, setChoice }) as const, [choice, theme]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
export function useTheme() {
  const value = use(ThemeContext);
  if (!value) throw new Error('useTheme needs ThemeProvider');
  return value;
}
