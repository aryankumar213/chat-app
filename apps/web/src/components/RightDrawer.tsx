import { useState } from 'react';
import {
  Activity,
  Bot,
  FileText,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  AI_PERSONAS,
  type AIConfig,
  type AIPersona,
  type Channel,
  type UserProfile,
} from '@aether/shared';

export interface TelemetryEvent {
  id: string;
  event: string;
  detail: string;
  timestamp: number;
}

interface RightDrawerProps {
  channel: Channel;
  onlineUsers: UserProfile[];
  aiConfig: AIConfig;
  connected: boolean;
  latencyMs: number | null;
  telemetry: TelemetryEvent[];
  onChangePersona: (persona: AIPersona) => void;
  onSummarizeChannel: () => void;
  onClose: () => void;
}

export function RightDrawer({
  channel,
  onlineUsers,
  aiConfig,
  connected,
  latencyMs,
  telemetry,
  onChangePersona,
  onSummarizeChannel,
  onClose,
}: RightDrawerProps) {
  const [tab, setTab] = useState<'copilot' | 'telemetry'>('copilot');

  return (
    <aside className="flex h-full w-76 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
      {/* Drawer Tabs */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
        <div className="flex rounded-xl bg-[var(--bg-surface)] p-0.5">
          <button
            type="button"
            onClick={() => setTab('copilot')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              tab === 'copilot'
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            Copilot
          </button>
          <button
            type="button"
            onClick={() => setTab('telemetry')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              tab === 'telemetry'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            WS Live
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {tab === 'copilot' ? (
        <div className="flex-1 space-y-5 overflow-y-auto p-3.5">
          {/* Quick AI Thread Action */}
          <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Channel AI Actions
            </div>
            <p className="mb-3 text-[12px] leading-relaxed text-[var(--text-secondary)]">
              Synthesize recent messages or switch the AI persona tailored to{' '}
              <span className="font-mono text-[var(--text-primary)]">
                #{channel.slug}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={onSummarizeChannel}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-400"
            >
              <FileText className="h-3.5 w-3.5" />
              Summarize Recent Thread
            </button>
          </div>

          {/* Persona Selector */}
          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Channel AI Persona
            </div>
            <div className="space-y-1.5">
              {(Object.keys(AI_PERSONAS) as AIPersona[]).map((personaKey) => {
                const p = AI_PERSONAS[personaKey];
                const selected = channel.aiPersona === personaKey;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangePersona(p.id)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-indigo-500/45 bg-indigo-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                        {p.label}
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: p.badgeColor }}
                      />
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {p.tagline}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Members */}
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              <span className="flex items-center gap-1">
                <Users className="h-3 w-3" />
                Active Members
              </span>
              <span>{onlineUsers.length}</span>
            </div>
            <div className="space-y-1.5">
              {onlineUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-7 w-7 shrink-0 rounded-lg object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold text-white"
                      style={{ backgroundColor: user.avatarColor }}
                    >
                      {user.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {user.name}
                    </div>
                    <div className="truncate text-[10.5px] text-[var(--text-muted)]">
                      {user.role}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden p-3.5">
          {/* Socket Metrics */}
          <div className="mb-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
              <div className="text-[10px] text-[var(--text-muted)] uppercase">
                Transport
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-400">
                {connected ? 'WS Connected' : 'Offline'}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
              <div className="text-[10px] text-[var(--text-muted)] uppercase">
                Ping RTT
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-cyan-400">
                {latencyMs !== null ? `${latencyMs} ms` : '—'}
              </div>
            </div>
          </div>

          <div className="mb-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-[11px]">
            <div className="text-[var(--text-muted)]">
              provider:{' '}
              <span className="text-indigo-300">{aiConfig.provider}</span>
            </div>
            <div className="truncate text-[var(--text-muted)]">
              model: <span className="text-zinc-200">{aiConfig.model}</span>
            </div>
            <div className="truncate text-[var(--text-muted)]">
              room: <span className="text-cyan-300">{channel.id}</span>
            </div>
          </div>

          <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            Realtime Event Stream
          </div>
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 font-mono text-[10.5px]">
            {telemetry.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-center text-[var(--text-muted)]">
                Waiting for socket events…
              </div>
            ) : (
              telemetry.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-indigo-300">
                      {item.event}
                    </span>
                    <span className="text-[9.5px] text-[var(--text-muted)]">
                      {new Date(item.timestamp).toLocaleTimeString([], {
                        hour12: false,
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[var(--text-secondary)]">
                    {item.detail}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
