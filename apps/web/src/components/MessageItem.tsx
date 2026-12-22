import { motion } from 'framer-motion';
import {
  Bot,
  CornerUpLeft,
  FileCode2,
  Sparkles,
  Square,
  Trash2,
  Zap,
} from 'lucide-react';
import type { Message } from '@aether/shared';
import { CodeBlock, MarkdownRenderer } from './MarkdownRenderer';

const QUICK_EMOJIS = ['👍', '🔥', '🚀', '🧠', '❤️'];

interface MessageItemProps {
  message: Message;
  currentUserId: string;
  onReply: (message: Message) => void;
  onReact: (messageId: string, emoji: string) => void;
  onDelete: (messageId: string) => void;
  onStopStream: (messageId: string) => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MessageItem({
  message,
  currentUserId,
  onReply,
  onReact,
  onDelete,
  onStopStream,
}: MessageItemProps) {
  const isStreaming = message.isAI && message.aiMeta?.status === 'streaming';
  const isOwn = message.authorId === currentUserId;
  const initials = message.authorName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={`group relative flex gap-3.5 rounded-2xl border px-4 py-3.5 transition-colors ${
        message.isAI
          ? isStreaming
            ? 'ai-card-streaming'
            : 'border-indigo-500/20 bg-indigo-500/[0.04] hover:border-indigo-500/30'
          : 'border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]'
      }`}
    >
      {/* Avatar */}
      <div className="relative mt-0.5 shrink-0">
        {message.isAI ? (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-md"
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)',
            }}
          >
            <Bot className="h-4.5 w-4.5" />
          </div>
        ) : message.authorAvatarUrl ? (
          <img
            src={message.authorAvatarUrl}
            alt={message.authorName}
            className="h-9 w-9 rounded-xl object-cover shadow-sm"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-xs font-semibold text-white shadow-sm"
            style={{ backgroundColor: message.authorColor }}
          >
            {initials || 'DV'}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="min-w-0 flex-1">
        {/* Header */}
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="text-[13.5px] font-semibold tracking-tight text-[var(--text-primary)]">
            {message.authorName}
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
              message.isAI
                ? 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30'
                : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
            }`}
          >
            {message.isAI && <Sparkles className="h-2.5 w-2.5 text-cyan-400" />}
            {message.authorRole}
          </span>

          {message.aiMeta && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              <Zap className="h-2.5 w-2.5 text-amber-400" />
              {message.aiMeta.provider}/{message.aiMeta.model}
              {message.aiMeta.latencyMs !== undefined && (
                <span>· {message.aiMeta.latencyMs}ms</span>
              )}
              {message.aiMeta.tokensApprox !== undefined && (
                <span>· ~{message.aiMeta.tokensApprox} tok</span>
              )}
            </span>
          )}

          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            {formatTime(message.createdAt)}
          </span>
        </div>

        {/* Reply reference */}
        {message.replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border-l-2 border-indigo-400/70 bg-[var(--bg-hover)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)]">
            <CornerUpLeft className="h-3 w-3 shrink-0 text-indigo-400" />
            <span className="font-medium text-[var(--text-primary)]">
              {message.replyTo.authorName}:
            </span>
            <span className="truncate">{message.replyTo.preview}</span>
          </div>
        )}

        {/* Content */}
        <MarkdownRenderer
          content={message.content || (isStreaming ? '' : '_Empty message_')}
          isStreaming={isStreaming}
        />

        {/* Code Attachment */}
        {message.attachment && (
          <div className="mt-2.5">
            <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
              <FileCode2 className="h-3.5 w-3.5 text-cyan-400" />
              <span>Attached snippet:</span>
              <span className="font-mono text-[var(--text-primary)]">
                {message.attachment.filename}
              </span>
            </div>
            <CodeBlock
              language={message.attachment.language}
              value={message.attachment.code}
            />
          </div>
        )}

        {/* Streaming controls */}
        {isStreaming && (
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStopStream(message.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11.5px] font-medium text-rose-300 transition hover:bg-rose-500/20"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop generating
            </button>
            <span className="font-mono text-[11px] text-indigo-300/80">
              Streaming via WebSocket…
            </span>
          </div>
        )}

        {/* Reactions */}
        {message.reactions.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {message.reactions.map((reaction) => {
              const active = reaction.userIds.includes(currentUserId);
              return (
                <button
                  key={reaction.emoji}
                  type="button"
                  onClick={() => onReact(message.id, reaction.emoji)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] transition ${
                    active
                      ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span>{reaction.emoji}</span>
                  <span className="font-mono text-[10.5px]">
                    {reaction.userIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hover Action Bar */}
      {!isStreaming && (
        <div className="pointer-events-none absolute -top-3 right-3 flex items-center gap-0.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1 opacity-0 shadow-lg transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact(message.id, emoji)}
              className="rounded-lg px-1.5 py-1 text-xs transition hover:bg-[var(--bg-hover)]"
              title={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
          <div className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />
          <button
            type="button"
            onClick={() => onReply(message)}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            title="Reply"
          >
            <CornerUpLeft className="h-3.5 w-3.5" />
          </button>
          {(isOwn || message.isAI) && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-rose-500/15 hover:text-rose-400"
              title="Delete message"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
