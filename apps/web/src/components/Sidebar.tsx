import {
  Bot,
  Cpu,
  Hash,
  LogOut,
  Plus,
  Settings2,
  Sparkles,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { AIConfig, Channel, UserProfile } from '@aether/shared';

interface SidebarProps {
  channels: Channel[];
  activeChannelId: string;
  unreadByChannel: Record<string, number>;
  onlineUsers: UserProfile[];
  currentUser: UserProfile | null;
  connected: boolean;
  latencyMs: number | null;
  aiConfig: AIConfig;
  onSelectChannel: (channelId: string) => void;
  onOpenCreateChannel: () => void;
  onOpenAISettings: () => void;
  onOpenProfile: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  channels,
  activeChannelId,
  unreadByChannel,
  onlineUsers,
  currentUser,
  connected,
  latencyMs,
  aiConfig,
  onSelectChannel,
  onOpenCreateChannel,
  onOpenAISettings,
  onOpenProfile,
  onSignOut,
}: SidebarProps) {
  const publicChannels = channels.filter((c) => c.type === 'public');
  const aiThreads = channels.filter((c) => c.type === 'ai-direct');

  return (
    <aside className="flex h-full w-68 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-md shadow-indigo-500/25"
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)',
            }}
          >
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[14.5px] font-semibold tracking-tight text-[var(--text-primary)]">
                Aether
              </span>
              <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-indigo-300">
                RT+AI
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              {connected ? (
                <>
                  <Wifi className="h-3 w-3 text-emerald-400" />
                  <span>Live</span>
                  {latencyMs !== null && (
                    <span className="font-mono text-emerald-400/90">
                      · {latencyMs}ms
                    </span>
                  )}
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3 text-rose-400" />
                  <span className="text-rose-400">Reconnecting…</span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCreateChannel}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          title="New channel or AI thread"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Nav */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {/* Public Channels */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            <span>Channels</span>
            <span>{publicChannels.length}</span>
          </div>
          <div className="space-y-0.5">
            {publicChannels.map((ch) => {
              const active = ch.id === activeChannelId;
              const unread = unreadByChannel[ch.id] ?? 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChannel(ch.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13.5px] transition ${
                    active
                      ? 'bg-indigo-500/15 font-medium text-[var(--text-primary)] ring-1 ring-indigo-500/30'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Hash
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-indigo-400' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <span className="truncate">{ch.slug}</span>
                  </span>
                  {unread > 0 && (
                    <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Direct AI Threads */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            <span>AI Direct Threads</span>
            <span>{aiThreads.length}</span>
          </div>
          <div className="space-y-0.5">
            {aiThreads.map((ch) => {
              const active = ch.id === activeChannelId;
              const unread = unreadByChannel[ch.id] ?? 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChannel(ch.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13.5px] transition ${
                    active
                      ? 'bg-cyan-500/15 font-medium text-[var(--text-primary)] ring-1 ring-cyan-500/30'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Bot
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-cyan-400' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <span className="truncate">{ch.name}</span>
                  </span>
                  {unread > 0 && (
                    <span className="rounded-full bg-cyan-500 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-950">
                      {unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active AI Engine Card */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
              <Cpu className="h-3.5 w-3.5 text-indigo-400" />
              Active AI Engine
            </span>
            <button
              type="button"
              onClick={onOpenAISettings}
              className="rounded-md p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Configure AI provider"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[var(--bg-surface-elevated)] px-2.5 py-1.5">
            <div className="min-w-0">
              <div className="truncate font-mono text-[11.5px] font-medium text-indigo-300">
                {aiConfig.provider.toUpperCase()}
              </div>
              <div className="truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                {aiConfig.model}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAISettings}
              className="shrink-0 rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-indigo-400/50 hover:text-[var(--text-primary)]"
            >
              Switch
            </button>
          </div>
        </div>

        {/* Online Presence */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            <span>Online</span>
            <span className="text-emerald-400">{onlineUsers.length}</span>
          </div>
          <div className="space-y-1">
            {onlineUsers.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12.5px] text-[var(--text-secondary)]"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {u.name}
                </span>
                <span className="ml-auto truncate text-[10.5px] text-[var(--text-muted)]">
                  {u.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Current User Footer */}
      {currentUser && (
        <div className="flex items-center gap-1.5 border-t border-[var(--border-subtle)] p-3">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-left transition hover:border-[var(--border-strong)]"
          >
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="h-8 w-8 shrink-0 rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                {currentUser.name}
              </div>
              <div className="truncate text-[11px] text-[var(--text-muted)]">
                {currentUser.email || currentUser.role}
              </div>
            </div>
            <UserCheck className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[var(--text-muted)] transition hover:border-rose-500/40 hover:text-rose-400"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
