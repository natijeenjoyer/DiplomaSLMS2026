import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguageStore, type Language } from '@/stores/language.store';

const LABELS: Record<Language, string> = { en: 'EN', kz: 'ҚАЗ', ru: 'РУС' };
const LANGS: Language[] = ['en', 'kz', 'ru'];

export function LanguageSwitcher() {
  const { lang, setLang } = useLanguageStore();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-fg hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {LABELS[lang]}
          <ChevronDown size={14} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-[100px] rounded-xl border border-border bg-card p-1 shadow-lg"
        >
          {LANGS.map((l) => (
            <DropdownMenu.Item
              key={l}
              onSelect={() => setLang(l)}
              className={cn(
                'cursor-pointer rounded-lg px-3 py-2 text-sm outline-none hover:bg-muted',
                l === lang && 'font-semibold text-primary',
              )}
            >
              {LABELS[l]}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
