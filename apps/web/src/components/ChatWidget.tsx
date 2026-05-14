import { MessageCircle, Minus, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getQuickReplyResponse, getResponse } from '@/lib/assistant';
import type { AssistantResponse, BookRef, QuickReply } from '@/lib/assistant';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useChatStore } from '@/stores/chat.store';

const TYPING_DELAY_MS = 450;

// ── Markdown renderer (bold, lists, links — no deps) ─────────────────────────

function renderMarkdown(text: string) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let key = 0;

  function inlineFormat(line: string): React.ReactNode {
    const parts = line.split(/(\*\*[^*]+\*\*|\[([^\]]+)\]\(([^)]+)\))/g);
    return parts.map((part, i) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        return <a key={i} href={href} className="underline text-primary">{label}</a>;
      }
      return part;
    });
  }

  for (const line of lines) {
    if (line.startsWith('- ') || line.startsWith('• ')) {
      elements.push(
        <li key={key++} className="ml-4 list-disc">{inlineFormat(line.slice(2))}</li>,
      );
    } else if (line.trim() === '') {
      elements.push(<br key={key++} />);
    } else {
      elements.push(<p key={key++}>{inlineFormat(line)}</p>);
    }
  }

  return <>{elements}</>;
}

// ── Book mini-card ────────────────────────────────────────────────────────────

function BookCard({ book }: { book: BookRef }) {
  return (
    <Link
      to={`/books/${book.id}`}
      className="block rounded-lg border border-border bg-bg px-3 py-2 hover:bg-muted transition-colors mt-1"
    >
      <p className="text-xs font-medium text-fg line-clamp-1">{book.title}</p>
      <p className="text-xs text-muted-fg line-clamp-1">{book.authors.join(', ')}</p>
      {book.availableCopies > 0 && (
        <span className="text-xs text-green-600 dark:text-green-400">Available</span>
      )}
    </Link>
  );
}

// ── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({ role, text, response }: {
  role: 'user' | 'assistant';
  text: string;
  response?: AssistantResponse;
}) {
  const isUser = role === 'user';
  return (
    <div className={cn('flex flex-col gap-1', isUser ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'rounded-2xl px-3 py-2 text-sm max-w-[85%] leading-relaxed',
          isUser
            ? 'bg-primary text-primary-fg rounded-br-sm'
            : 'bg-muted text-fg rounded-bl-sm',
        )}
      >
        {isUser ? text : renderMarkdown(text)}
      </div>
      {response?.books && response.books.length > 0 && (
        <div className="w-[85%] space-y-1">
          {response.books.map((b) => <BookCard key={b.id} book={b} />)}
        </div>
      )}
      {response?.links && response.links.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1">
          {response.links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="text-xs rounded-full border border-primary/50 px-2 py-0.5 text-primary hover:bg-primary/10 transition-colors"
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Typing indicator ──────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-start">
      <div className="bg-muted rounded-2xl rounded-bl-sm px-3 py-2">
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-muted-fg animate-bounce"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main widget ───────────────────────────────────────────────────────────────

export function ChatWidget() {
  const { t, i18n } = useTranslation('chat');
  const { user } = useAuthStore();
  const { isOpen, messages, isTyping, open, close, toggle, addUserMessage, addAssistantMessage, setTyping } = useChatStore();
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasShownWelcome = useRef(false);

  // Show welcome message on first open
  useEffect(() => {
    if (isOpen && messages.length === 0 && !hasShownWelcome.current) {
      hasShownWelcome.current = true;
      setTyping(true);
      setTimeout(() => {
        void getResponse('hi', { user, language: i18n.language }).then((res) => {
          addAssistantMessage(res.text, res);
        });
      }, TYPING_DELAY_MS);
    }
  }, [isOpen, messages.length, user, i18n.language, setTyping, addAssistantMessage]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;
    setInput('');
    addUserMessage(trimmed);
    setTyping(true);
    await new Promise((r) => setTimeout(r, TYPING_DELAY_MS));
    try {
      const res = await getResponse(trimmed, { user, language: i18n.language });
      addAssistantMessage(res.text, res);
    } catch {
      addAssistantMessage(t('error'), { text: t('error') });
    }
  }

  async function sendChip(qr: QuickReply) {
    if (isTyping) return;
    addUserMessage(qr.label);
    setTyping(true);
    await new Promise((r) => setTimeout(r, TYPING_DELAY_MS));
    try {
      const res = await getQuickReplyResponse(qr.action, { user, language: i18n.language });
      addAssistantMessage(res.text, res);
    } catch {
      addAssistantMessage(t('error'), { text: t('error') });
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');
  const quickReplies = lastAssistantMsg?.response?.quickReplies ?? [];

  return (
    <>
      {/* Floating trigger button */}
      <button
        onClick={toggle}
        aria-label={t('trigger')}
        className={cn(
          'fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-all',
          'bg-primary text-primary-fg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
          isOpen && 'scale-90',
        )}
      >
        {isOpen ? <X size={22} /> : <MessageCircle size={22} />}
      </button>

      {/* Panel */}
      {isOpen && (
        <div
          className={cn(
            'fixed z-50 flex flex-col overflow-hidden',
            'bottom-24 right-6 w-[380px] h-[560px] rounded-2xl shadow-2xl border border-border bg-card',
            // Full-screen on small screens
            'max-sm:inset-0 max-sm:bottom-0 max-sm:right-0 max-sm:w-full max-sm:h-full max-sm:rounded-none',
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card shrink-0">
            <div className="flex items-center gap-2">
              <div className="relative">
                <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                  <MessageCircle size={16} className="text-primary" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-green-500 border-2 border-card" />
              </div>
              <div>
                <p className="text-sm font-semibold text-fg leading-none">{t('header.title')}</p>
                <p className="text-xs text-green-600 dark:text-green-400">{t('header.online')}</p>
              </div>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => open()}
                aria-label="Minimize"
                className="rounded-lg p-1.5 text-muted-fg hover:text-fg hover:bg-muted transition-colors"
              >
                <Minus size={16} />
              </button>
              <button
                onClick={close}
                aria-label={t('header.close')}
                className="rounded-lg p-1.5 text-muted-fg hover:text-fg hover:bg-muted transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Message list */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                role={msg.role}
                text={msg.text}
                response={msg.response}
              />
            ))}
            {isTyping && <TypingIndicator />}
            <div ref={bottomRef} />
          </div>

          {/* Quick reply chips — bypass fuzzy matching via sendChip */}
          {quickReplies.length > 0 && (
            <div className="px-4 pb-2 flex flex-wrap gap-1.5 shrink-0">
              {quickReplies.map((qr) => (
                <button
                  key={qr.action}
                  onClick={() => void sendChip(qr)}
                  disabled={isTyping}
                  className="rounded-full border border-border px-3 py-1 text-xs text-muted-fg hover:bg-muted hover:text-fg transition-colors disabled:opacity-50"
                >
                  {qr.label}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <div className="border-t border-border px-3 py-3 flex gap-2 items-center shrink-0">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t('input.placeholder')}
              disabled={isTyping}
              className="flex-1 rounded-xl border border-border bg-bg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
            />
            <button
              onClick={() => void send(input)}
              disabled={!input.trim() || isTyping}
              aria-label={t('input.send')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              <Send size={15} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
