import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CheckCheck, Clock, FileText, Paperclip, Phone, RotateCcw, SendHorizonal, Video } from 'lucide-react';
import { useFileUrl, useReadBy } from '@wibechat/react';
import { useRealtime } from '../context/RealtimeContext';
import { useCall } from '../context/CallContext';
import { useChatStatus } from '../context/ChatContext';
import { ChatUnavailable } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { dayLabel, lastSeenText } from '../lib/format';
import { useWibeThread } from '../chat/wibeEngine';
import { useLocalThread } from '../chat/localEngine';
import type { ThreadData, UiAttachment, UiMessage } from '../chat/types';
import type { User } from '../lib/api';

function AttachmentBody({ att, url, open }: { att: UiAttachment; url: string | null; open: () => void }) {
  if (att.kind === 'image') {
    return url ? (
      <button onClick={open} className="block">
        <img src={url} alt={att.name} className="mt-1 max-h-64 rounded-xl object-cover" />
      </button>
    ) : (
      <div className="mt-1 h-40 w-48 animate-pulse rounded-xl bg-black/20" />
    );
  }
  if (att.kind === 'audio' && url) return <audio src={url} controls className="mt-1 max-w-full" />;
  return (
    <button onClick={open} className="mt-1 flex items-center gap-2 rounded-xl bg-black/20 px-3 py-2 text-left text-sm">
      <FileText className="h-4 w-4 shrink-0" /> <span className="truncate">{att.name}</span>
    </button>
  );
}

/** Wibe Chat files are private: ask for a short-lived link just before showing one */
function WibeAttachment({ att }: { att: UiAttachment }) {
  const { url, refresh } = useFileUrl(att.wibeUri);
  return <AttachmentBody att={att} url={url} open={async () => window.open(await refresh(), '_blank', 'noopener')} />;
}

function LocalAttachment({ att }: { att: UiAttachment }) {
  const open = () => {
    // Data URLs can't be opened in a new tab directly; download instead
    const a = document.createElement('a');
    a.href = att.url!;
    a.download = att.name;
    a.click();
  };
  return <AttachmentBody att={att} url={att.url!} open={open} />;
}

function WibeReadTick({ id }: { id: number }) {
  const { isRead } = useReadBy(id);
  return isRead ? <CheckCheck className="h-3.5 w-3.5 text-sky-300" aria-label="Read" /> : <Check className="h-3.5 w-3.5" aria-label="Sent" />;
}

function Bubble({ m, onRetry }: { m: UiMessage; onRetry: () => void }) {
  const time = new Date(m.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  let tick: React.ReactNode = null;
  if (m.mine) {
    if (m.pending) tick = <Clock className="h-3 w-3" aria-label="Sending" />;
    else if (m.failed) tick = null;
    else if (m.read === 'ask-wibe') tick = <WibeReadTick id={m.id} />;
    else if (m.read === true) tick = <CheckCheck className="h-3.5 w-3.5 text-sky-300" aria-label="Read" />;
    else tick = <Check className="h-3.5 w-3.5" aria-label="Sent" />;
  }
  return (
    <div className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[78%] rounded-3xl px-4 py-2 text-[15px] leading-snug ${
          m.mine ? 'rounded-br-lg bg-gradient-to-br from-brand-500 to-grape-500 text-white' : 'rounded-bl-lg bg-ink-800 text-white'
        } ${m.failed ? 'opacity-60' : ''}`}
      >
        {m.attachments.map((a) => (a.wibeUri ? <WibeAttachment key={a.key} att={a} /> : <LocalAttachment key={a.key} att={a} />))}
        {m.html && <div className="msg-html break-words" dangerouslySetInnerHTML={{ __html: m.html }} />}
        <div className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${m.mine ? 'text-white/70' : 'text-ink-400'}`}>
          {time}
          {tick}
        </div>
        {m.failed && (
          <button onClick={onRetry} className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-200">
            <RotateCcw className="h-3 w-3" /> Not sent · Retry
          </button>
        )}
      </div>
    </div>
  );
}

function ThreadView({ person, data }: { person: User; data: ThreadData }) {
  const { messages, loading, error, hasMore, loadMore, send, sendFile, retry, typing, notifyTyping, stopTyping, maxFileBytes } = data;
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const prevHeight = useRef(0);

  // Keep the newest message in view, and keep the position when older messages load above
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
    else if (prevHeight.current) el.scrollTop += el.scrollHeight - prevHeight.current;
    prevHeight.current = el.scrollHeight;
  }, [messages, typing]);

  useEffect(() => {
    stickToBottom.current = true;
  }, [person.id]);

  function onScroll() {
    const el = scrollRef.current!;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    prevHeight.current = el.scrollHeight;
    if (el.scrollTop < 60 && hasMore && !loading) loadMore();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setText('');
    stopTyping();
    stickToBottom.current = true;
    setSendError(null);
    await send(content).catch((err: Error) => setSendError(err.message));
  }

  async function attach(file?: File) {
    if (!file) return;
    if (file.size > maxFileBytes) return setSendError(`Files up to ${Math.round(maxFileBytes / 1024 / 1024)} MB, please.`);
    stickToBottom.current = true;
    setSendError(null);
    await sendFile(file).catch((err: Error) => setSendError(err.message));
  }

  return (
    <>
      <div ref={scrollRef} onScroll={onScroll} className="no-scrollbar min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-4">
        {loading && messages.length === 0 && <div className="py-10 text-center text-sm text-ink-400">Loading messages…</div>}
        {error && <div className="py-4 text-center text-sm text-red-300">{error}</div>}
        {!loading && messages.length === 0 && !error && (
          <div className="flex flex-col items-center py-14 text-center">
            <Avatar user={person} size="lg" />
            <p className="mt-4 font-semibold">Start chatting with {person.name.split(' ')[0]}</p>
            <p className="mt-1 text-sm text-ink-400">Say hi 👋, or skip the typing and call.</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || new Date(prev.timestamp * 1000).toDateString() !== new Date(m.timestamp * 1000).toDateString();
          return (
            <Fragment key={m.key}>
              {newDay && (
                <div className="py-3 text-center">
                  <span className="rounded-full bg-ink-800 px-3 py-1 text-[11px] font-medium text-ink-300">{dayLabel(m.timestamp)}</span>
                </div>
              )}
              <Bubble m={m} onRetry={() => m.localId && retry(m.localId)} />
            </Fragment>
          );
        })}
        {typing && (
          <div className="flex items-center gap-2 pt-1" aria-label={`${person.name} is typing`}>
            <div className="flex gap-1 rounded-3xl rounded-bl-lg bg-ink-800 px-4 py-3">
              {[0, 1, 2].map((d) => (
                <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-300" style={{ animationDelay: `${d * 0.15}s` }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {sendError && <div className="bg-red-500/10 px-4 py-1.5 text-center text-xs text-red-300">{sendError}</div>}
      <form onSubmit={submit} className="flex items-end gap-2 border-t border-white/5 bg-ink-900/90 px-3 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => fileRef.current?.click()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-300 hover:bg-white/5 hover:text-white" aria-label="Send a photo or file">
          <Paperclip className="h-5 w-5" />
        </button>
        <input ref={fileRef} type="file" hidden onChange={(e) => (attach(e.target.files?.[0]), (e.target.value = ''))} />
        <textarea
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value) notifyTyping();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Message…"
          aria-label="Message"
          className="input max-h-32 min-h-[44px] flex-1 resize-none rounded-3xl py-2.5"
        />
        <button disabled={!text.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-grape-500 shadow-glow transition disabled:opacity-40 disabled:shadow-none" aria-label="Send">
          <SendHorizonal className="h-5 w-5" />
        </button>
      </form>
    </>
  );
}

function WibeThread({ person }: { person: User }) {
  return <ThreadView person={person} data={useWibeThread(person)} />;
}

function LocalThread({ person }: { person: User }) {
  return <ThreadView person={person} data={useLocalThread(person)} />;
}

export function ChatThread() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { person, peopleLoading } = useRealtime();
  const { startCall } = useCall();
  const { engine } = useChatStatus();
  const p = person(id!);

  if (!p) return <div className="p-10 text-center text-sm text-ink-400">{peopleLoading ? 'Loading…' : 'This person is not available.'}</div>;

  return (
    <div className="fixed inset-0 z-20 mx-auto flex max-w-lg flex-col border-x border-white/5 bg-ink-950">
      <header className="flex items-center gap-3 border-b border-white/5 bg-ink-900/90 px-3 py-2.5 backdrop-blur">
        <button onClick={() => navigate(-1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/5" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button onClick={() => navigate(`/u/${p.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Avatar user={p} size="sm" />
          <div className="min-w-0">
            <div className="truncate font-semibold">{p.name}</div>
            <div className={`truncate text-xs ${p.online ? 'text-emerald-400' : 'text-ink-400'}`}>{p.online ? 'Online' : lastSeenText(p.lastSeen)}</div>
          </div>
        </button>
        <button onClick={() => startCall(p, 'audio')} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-300 hover:bg-white/5 hover:text-emerald-400" aria-label="Voice call">
          <Phone className="h-5 w-5" />
        </button>
        <button onClick={() => startCall(p, 'video')} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-300 hover:bg-white/5 hover:text-grape-400" aria-label="Video call">
          <Video className="h-5 w-5" />
        </button>
      </header>
      {engine === 'wibe' ? (
        <WibeThread key={p.id} person={p} />
      ) : engine === 'local' ? (
        <LocalThread key={p.id} person={p} />
      ) : (
        <div className="flex-1">
          <ChatUnavailable />
        </div>
      )}
    </div>
  );
}
