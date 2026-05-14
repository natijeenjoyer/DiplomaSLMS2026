import { create } from 'zustand';
import type { AssistantResponse } from '@/lib/assistant';

export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  response?: AssistantResponse;
  timestamp: number;
}

interface ChatState {
  isOpen: boolean;
  messages: ChatMessage[];
  isTyping: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  addUserMessage: (text: string) => string;
  addAssistantMessage: (text: string, response: AssistantResponse) => void;
  setTyping: (typing: boolean) => void;
}

let msgId = 0;
function nextId() {
  return String(++msgId);
}

export const useChatStore = create<ChatState>()((set) => ({
  isOpen: false,
  messages: [],
  isTyping: false,

  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),

  addUserMessage: (text) => {
    const id = nextId();
    set((s) => ({
      messages: [...s.messages, { id, role: 'user', text, timestamp: Date.now() }],
    }));
    return id;
  },

  addAssistantMessage: (text, response) => {
    set((s) => ({
      messages: [
        ...s.messages,
        { id: nextId(), role: 'assistant', text, response, timestamp: Date.now() },
      ],
      isTyping: false,
    }));
  },

  setTyping: (typing) => set({ isTyping: typing }),
}));
