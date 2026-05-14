import enChat from '../locales/en/chat.json';
import kkChat from '../locales/kk/chat.json';
import ruChat from '../locales/ru/chat.json';
import { api } from './api';
import type { AuthUser } from '@/stores/auth.store';

// ── Public types ──────────────────────────────────────────────────────────────
// These are the ONLY types the ChatWidget cares about.
// When this service is replaced with a RAG backend call, these types stay the same.

export interface BookRef {
  id: string;
  title: string;
  authors: string[];
  availableCopies: number;
}

export type QuickReplyAction = 'findBook' | 'myLoans' | 'rules' | 'fines';

export interface QuickReply {
  label: string;
  action: QuickReplyAction;
}

export interface AssistantResponse {
  text: string;
  books?: BookRef[];
  links?: Array<{ label: string; to: string }>;
  quickReplies?: QuickReply[];
}

export interface AssistantContext {
  user: AuthUser | null;
  language: string;
}

// ── Hardcoded settings fallback ───────────────────────────────────────────────
// TODO: replace with a public settings endpoint once /api/public/settings is exposed.
const DEFAULTS = {
  loan_period_days: 14,
  max_books_per_user: 5,
  fine_rate_per_day_kzt: 50,
};

// ── Intent patterns ───────────────────────────────────────────────────────────
// Evaluated top-to-bottom; first match wins.
// Catalog search is intentionally the catch-all (last) so bare titles/authors/ISBNs
// always get searched rather than hitting a "I don't understand" fallback.

const INTENT_PATTERNS: Array<{ test: (m: string) => boolean; handle: Handler }> = [
  { test: isGreeting, handle: handleGreeting },
  { test: isMyFines, handle: handleMyFines },
  { test: isMyLoans, handle: handleMyLoans },
  { test: isFaqFines, handle: handleFaqFines },
  { test: isFaqLoans, handle: handleFaqLoans },
  { test: isFaqHours, handle: handleFaqHours },
  { test: isFaqRules, handle: handleLibraryRules },
  { test: () => true, handle: handleCatalogSearch }, // catch-all: bare title/author/ISBN → search
];

type Handler = (message: string, ctx: AssistantContext, t: Translator) => Promise<AssistantResponse>;
type Translator = (key: string, vars?: Record<string, string | number>) => string;

// ── Main entry point (swap point) ─────────────────────────────────────────────

export async function getResponse(
  message: string,
  context: AssistantContext,
): Promise<AssistantResponse> {
  const t = makeTranslator(context.language);
  const lower = message.toLowerCase().trim();

  for (const { test, handle } of INTENT_PATTERNS) {
    if (test(lower)) {
      return handle(message, context, t);
    }
  }

  // Unreachable (catch-all always matches), but satisfies TypeScript
  return handleCatalogSearch(message, context, t);
}

// ── Chip entry point (bypasses fuzzy matching entirely) ───────────────────────
// Quick-reply chips call this directly so their action is guaranteed correct.

export async function getQuickReplyResponse(
  action: QuickReplyAction,
  context: AssistantContext,
): Promise<AssistantResponse> {
  const t = makeTranslator(context.language);
  switch (action) {
    case 'findBook': return handleFindBookPrompt(t);
    case 'myLoans':  return handleMyLoans('', context, t);
    case 'rules':    return handleLibraryRules('', context, t);
    case 'fines':    return handleFaqFines('', context, t);
  }
}

// ── Intent detectors ──────────────────────────────────────────────────────────

function isGreeting(m: string) {
  return /^(hi|hello|hey|sup|привет|здравствуй|сәлем|сәлемет|қайырлы)\b/i.test(m);
}

function isMyLoans(m: string) {
  return /my loans?|what.*have.*out|borrowed|мои (книги|выдачи)|менің (кітаптарым|берулерім)/i.test(m);
}

function isMyFines(m: string) {
  return /my fines?|my balance|мои штраф|менің айыппұл/i.test(m);
}

function isFaqFines(m: string) {
  return /\b(fine|fines|overdue|penalty|штраф|просроч|айыппұл|мерзімі өт)\b/i.test(m);
}

function isFaqLoans(m: string) {
  return /\b(loan period|how (many|long)|borrow|срок|сколько|максимум|беру мерзімі|қанша кітап)\b/i.test(m);
}

function isFaqHours(m: string) {
  return /\b(hours?|open|schedule|часы?|расписани|работает|жұмыс уақыт|кесте)\b/i.test(m);
}

function isFaqRules(m: string) {
  return /\b(rule|rules|policy|policies|правил|ереже)\b/i.test(m);
}

// ── Intent handlers ───────────────────────────────────────────────────────────

function makeQuickReplies(t: Translator): QuickReply[] {
  return [
    { label: t('quickReplies.findBook'), action: 'findBook' },
    { label: t('quickReplies.myLoans'),  action: 'myLoans' },
    { label: t('quickReplies.rules'),    action: 'rules' },
    { label: t('quickReplies.fines'),    action: 'fines' },
  ];
}

async function handleGreeting(_m: string, _ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  return { text: t('welcome'), quickReplies: makeQuickReplies(t) };
}

async function handleFindBookPrompt(t: Translator): Promise<AssistantResponse> {
  return { text: t('findBookPrompt') };
}

async function handleMyLoans(_m: string, ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  if (!ctx.user) {
    return { text: t('loginRequired'), links: [{ label: t('loginLink'), to: '/login' }] };
  }

  try {
    const res = await api.get<{ data: Array<{ id: string; book: { id: string; title: string; authors: string[] }; dueAt: string; status: string }> }>('/api/loans/me?status=ACTIVE&pageSize=5');
    const loans = res.data.data;
    if (loans.length === 0) return { text: t('myLoansEmpty') };

    const books: BookRef[] = loans.map((l) => ({
      id: l.book.id,
      title: l.book.title,
      authors: l.book.authors,
      availableCopies: 0,
    }));

    return {
      text: t('myLoansResult', { count: loans.length }),
      books,
      links: [{ label: t('quickReplies.myLoans'), to: '/me/loans' }],
    };
  } catch {
    return { text: t('error') };
  }
}

async function handleMyFines(_m: string, ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  if (!ctx.user) {
    return { text: t('loginRequired'), links: [{ label: t('loginLink'), to: '/login' }] };
  }

  try {
    const res = await api.get<{ data: Array<{ id: string; amount: number; status: string; loan: { book: { id: string; title: string; authors: string[] } } }> }>('/api/fines/me?status=PENDING&pageSize=10');
    const fines = res.data.data;
    if (fines.length === 0) return { text: t('myFinesEmpty') };

    const total = fines.reduce((sum, f) => sum + f.amount, 0);
    const books: BookRef[] = fines.map((f) => ({
      id: f.loan.book.id,
      title: f.loan.book.title,
      authors: f.loan.book.authors,
      availableCopies: 0,
    }));

    return {
      text: t('myFinesResult', { count: fines.length, total }),
      books,
      links: [{ label: t('quickReplies.fines'), to: '/me/fines' }],
    };
  } catch {
    return { text: t('error') };
  }
}

async function handleCatalogSearch(message: string, _ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  const query = extractSearchQuery(message);

  try {
    const res = await api.get<{ data: BookRef[] }>(`/api/books?q=${encodeURIComponent(query)}&pageSize=3`);
    const books = res.data.data;

    if (books.length === 0) {
      return {
        text: t('searchNoResults', { query }),
        quickReplies: makeQuickReplies(t),
      };
    }

    return {
      text: t('searchResults'),
      books,
      links: [{ label: 'Browse catalog', to: `/catalog?q=${encodeURIComponent(query)}` }],
    };
  } catch {
    return { text: t('searchError') };
  }
}

async function handleFaqFines(_m: string, _ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  return {
    text: t('faqFines', { rate: DEFAULTS.fine_rate_per_day_kzt }),
    links: [{ label: t('quickReplies.myLoans'), to: '/me/fines' }],
  };
}

async function handleFaqLoans(_m: string, _ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  return {
    text: t('faqLoans', { max: DEFAULTS.max_books_per_user, days: DEFAULTS.loan_period_days }),
  };
}

async function handleFaqHours(_m: string, _ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  return { text: t('faqHours') };
}

async function handleLibraryRules(_m: string, _ctx: AssistantContext, t: Translator): Promise<AssistantResponse> {
  return {
    text: t('faqRules', { max: DEFAULTS.max_books_per_user, days: DEFAULTS.loan_period_days }),
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractSearchQuery(message: string): string {
  const stripped = message
    .replace(/\b(find|search|looking for|do you have|show me|book(s)? (about|on)|найди|найти|покажи|есть ли|книги? (о|про|по)|кітап|іздеу|табу)\b/gi, '')
    .trim();
  return stripped || message.trim();
}

// Simple translator — uses statically imported locale bundles.
// Bypasses react hooks so this file stays framework-agnostic (pure async function).
type ChatLocale = Record<string, string | Record<string, string>>;

const LOCALES: Record<string, ChatLocale> = { en: enChat, ru: ruChat, kk: kkChat };

function makeTranslator(language: string): Translator {
  const locale: ChatLocale = LOCALES[language] ?? LOCALES['en']!;

  return (key: string, vars?: Record<string, string | number>) => {
    const parts = key.split('.');
    let val: unknown = locale;
    for (const part of parts) {
      if (val && typeof val === 'object') val = (val as Record<string, unknown>)[part];
    }
    if (typeof val !== 'string') return key;
    if (!vars) return val;
    return val.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ''));
  };
}
