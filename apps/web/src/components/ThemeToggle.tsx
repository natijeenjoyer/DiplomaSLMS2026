import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useThemeStore, type ThemeMode } from '@/stores/theme.store';

const CYCLE: ThemeMode[] = ['light', 'dark', 'system'];
const ICONS: Record<ThemeMode, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };
const LABELS: Record<ThemeMode, string> = {
  light: 'Switch to dark mode',
  dark: 'Switch to system mode',
  system: 'Switch to light mode',
};

export function ThemeToggle() {
  const { mode, setMode } = useThemeStore();
  const next = CYCLE[(CYCLE.indexOf(mode) + 1) % CYCLE.length] as ThemeMode;
  const Icon = ICONS[mode];
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setMode(next)}
      aria-label={LABELS[mode]}
    >
      <Icon size={18} />
    </Button>
  );
}
