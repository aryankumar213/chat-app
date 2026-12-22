import { useRef, useState, type KeyboardEvent } from 'react';
import {
  Code2,
  CornerUpLeft,
  SendHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { CodeAttachment, ReplyReference } from '@aether/shared';

const SLASH_COMMANDS = [
  {
    cmd: '/summarize',
    desc: 'Summarize recent messages & action items in this channel',
  },
  {
    cmd: '/review',
    desc: 'Review the latest or attached code snippet for bugs & edge cases',
  },
  {
    cmd: '/explain',
    desc: 'Explain architecture, tradeoffs, or a technical concept',
  },
  {
    cmd: '/brainstorm',
    desc: 'Generate implementation approaches & ideas',
  },
];

interface ComposerProps {
  channelName: string;
  isAIDirect: boolean;
  askAI: boolean;
  replyTo: ReplyReference | null;
  suggestions: string[];
  onToggleAskAI: () => void;
  onClearReply: () => void;
  onTyping: (isTyping: boolean) => void;
  onSend: (payload: {
    content: string;
    invokeAI: boolean;
    attachment?: CodeAttachment;
  }) => void;
}

export function Composer({
  channelName,
  isAIDirect,
  askAI,
  replyTo,
  suggestions,
  onToggleAskAI,
  onClearReply,
  onTyping,
  onSend,
}: ComposerProps) {
  const [text, setText] = useState('');
  const [showSnippetEditor, setShowSnippetEditor] = useState(false);
  const [snippetFilename, setSnippetFilename] = useState('snippet.ts');
  const [snippetLang, setSnippetLang] = useState('typescript');
  const [snippetCode, setSnippetCode] = useState('');
  const typingTimeoutRef = useRef<number | null>(null);

  const showSlashMenu = text.startsWith('/') && !text.includes(' ');

  const handleTextChange = (value: string) => {
    setText(value);
    onTyping(value.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      onTyping(false);
    }, 1800);
  };

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed && !snippetCode.trim()) return;

    const attachment: CodeAttachment | undefined = snippetCode.trim()
      ? {
          filename: snippetFilename.trim() || 'snippet.ts',
          language: snippetLang.trim() || 'typescript',
          code: snippetCode,
        }
      : undefined;

    onSend({
      content: trimmed || `Shared \`${attachment?.filename}\``,
      invokeAI: isAIDirect || askAI,
      attachment,
    });

    setText('');
    setSnippetCode('');
    setShowSnippetEditor(false);
    onTyping(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-app)]/85 px-4 pt-2.5 pb-4 backdrop-blur-xl">
      {/* Smart Suggestions */}
      {suggestions.length > 0 && (
        <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium text-[var(--text-muted)]">
            <Sparkles className="h-3 w-3 text-indigo-400" />
            Quick:
          </span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setText(suggestion)}
              className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11.5px] text-[var(--text-secondary)] transition hover:border-indigo-500/40 hover:text-[var(--text-primary)]"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {/* Main Composer Card */}
      <div className="relative rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl transition focus-within:border-indigo-500/50">
        {/* Slash Command Menu */}
        {showSlashMenu && (
          <div className="absolute right-0 bottom-full left-0 z-20 mb-2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1.5 shadow-2xl">
            <div className="px-2.5 py-1 text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              AI Slash Commands
            </div>
            {SLASH_COMMANDS.map((item) => (
              <button
                key={item.cmd}
                type="button"
                onClick={() => setText(`${item.cmd} `)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-[var(--bg-hover)]"
              >
                <span className="font-mono font-semibold text-indigo-400">
                  {item.cmd}
                </span>
                <span className="text-[var(--text-secondary)]">{item.desc}</span>
              </button>
            ))}
          </div>
        )}

        {/* Reply Quote Bar */}
        {replyTo && (
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3.5 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2 text-[var(--text-secondary)]">
              <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>Replying to</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {replyTo.authorName}
              </span>
              <span className="truncate text-[var(--text-muted)]">
                {replyTo.preview}
              </span>
            </div>
            <button
              type="button"
              onClick={onClearReply}
              className="rounded-md p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Code Attachment Editor */}
        {showSnippetEditor && (
          <div className="border-b border-[var(--border-subtle)] bg-[#0a0c12] p-3 text-zinc-200">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={snippetFilename}
                onChange={(e) => setSnippetFilename(e.target.value)}
                placeholder="filename.ts"
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-400"
              />
              <select
                value={snippetLang}
                onChange={(e) => setSnippetLang(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#121622] px-2.5 py-1 font-mono text-xs text-zinc-200 outline-none focus:border-indigo-400"
              >
                <option value="typescript">typescript</option>
                <option value="javascript">javascript</option>
                <option value="python">python</option>
                <option value="sql">sql</option>
                <option value="json">json</option>
                <option value="bash">bash</option>
                <option value="css">css</option>
              </select>
              <button
                type="button"
                onClick={() => setShowSnippetEditor(false)}
                className="ml-auto rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
              >
                Remove
              </button>
            </div>
            <textarea
              rows={4}
              value={snippetCode}
              onChange={(e) => setSnippetCode(e.target.value)}
              placeholder="Paste code snippet for realtime review or @ai analysis..."
              className="w-full resize-none rounded-xl border border-white/10 bg-black/40 p-2.5 font-mono text-xs text-zinc-100 outline-none focus:border-indigo-400"
            />
          </div>
        )}

        {/* Textarea */}
        <textarea
          rows={2}
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isAIDirect
              ? `Message ${channelName} (streams directly to AI)…`
              : `Message #${channelName} — type @ai or /summarize, Shift+Enter for newline`
          }
          className="w-full resize-none bg-transparent px-4 pt-3 pb-1 text-[14px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
        />

        {/* Bottom Action Toolbar */}
        <div className="flex items-center justify-between px-3 pb-2.5">
          <div className="flex items-center gap-1.5">
            {!isAIDirect && (
              <button
                type="button"
                onClick={onToggleAskAI}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                  askAI
                    ? 'bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-500/40'
                    : 'bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Automatically stream an AI response to this message"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ask AI</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSnippetEditor((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                showSnippetEditor || snippetCode.trim()
                  ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40'
                  : 'bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Attach Code</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[11px] text-[var(--text-muted)] sm:inline">
              Enter ↵
            </span>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!text.trim() && !snippetCode.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>Send</span>
              <SendHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
