/**
 * The shapes the chat screens draw. Both chat engines (Wibe Chat and the backup chat)
 * produce these, so the screens don't care which one is running.
 */
import type { User } from '../lib/api';

export interface UiAttachment {
  key: string;
  name: string;
  kind: 'image' | 'audio' | 'video' | 'file';
  /** Ready-to-open address (backup chat) */
  url?: string;
  /** Wibe Chat upload; turned into a short-lived link when shown */
  wibeUri?: string;
}

export interface UiMessage {
  key: string;
  id: number;
  mine: boolean;
  /** Safe HTML to show */
  html: string;
  /** Unix seconds */
  timestamp: number;
  attachments: UiAttachment[];
  pending?: boolean;
  failed?: boolean;
  localId?: string;
  /** Read state of my own message: known directly (backup) or asked from Wibe Chat */
  read?: boolean | 'ask-wibe';
}

export interface ThreadData {
  messages: UiMessage[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  send: (text: string) => Promise<void>;
  sendFile: (file: File) => Promise<void>;
  retry: (localId: string) => void;
  /** The other person is typing */
  typing: boolean;
  notifyTyping: () => void;
  stopTyping: () => void;
  /** Largest file the engine accepts, in bytes */
  maxFileBytes: number;
}

export interface UiConversation {
  key: string;
  person?: User;
  name: string;
  preview: string;
  lastMine: boolean;
  /** Unix seconds */
  timestamp: number;
  unread: number;
}

export function escapeHtml(text: string): string {
  const escaped = text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  // Make web links clickable
  return `<p>${escaped.replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}">${url}</a>`).replace(/\n/g, '<br>')}</p>`;
}

export function kindOf(mime: string, name: string): UiAttachment['kind'] {
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(name)) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  return 'file';
}
