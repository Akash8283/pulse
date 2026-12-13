import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'light' | 'dark';

function current(): Theme {
  return document.documentElement.classList.contains('light') ? 'light' : 'dark';
}

function apply(t: Theme) {
  document.documentElement.classList.toggle('light', t === 'light');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f8f5f0' : '#0d0c0b');
  localStorage.setItem('pulse-theme', t);
  window.dispatchEvent(new Event('pulse-theme'));
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(current);
  useEffect(() => {
    const sync = () => setTheme(current());
    window.addEventListener('pulse-theme', sync);
    return () => window.removeEventListener('pulse-theme', sync);
  }, []);
  return { theme, toggle: () => apply(theme === 'light' ? 'dark' : 'light') };
}

/** Light/dark switch. `withLabel` shows the words next to the icon (sidebar on PC). */
export function ThemeToggle({ withLabel = false, className = '' }: { withLabel?: boolean; className?: string }) {
  const { theme, toggle } = useTheme();
  const Icon = theme === 'light' ? Moon : Sun;
  const label = theme === 'light' ? 'Dark mode' : 'Light mode';
  return (
    <button onClick={toggle} title={label} aria-label={label} className={className || 'icon-btn'}>
      <Icon className="h-[19px] w-[19px]" strokeWidth={1.6} />
      {withLabel && <span className="hidden lg:inline">{label}</span>}
    </button>
  );
}
