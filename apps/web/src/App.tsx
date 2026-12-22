import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Hash,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  AI_PERSONAS,
  type AIConfig,
  type AIPersona,
  type AIProvider,
  type Channel,
  type CodeAttachment,
  type CreateChannelPayload,
  type Message,
  type ReplyReference,
  type TypingState,
  type UserProfile,
} from '@aether/shared';
import { createAetherSocket, type TypedSocket } from './lib/socket';
import { Sidebar } from './components/Sidebar';
import { MessageItem } from './components/MessageItem';
import { Composer } from './components/Composer';
import { RightDrawer, type TelemetryEvent } from './components/RightDrawer';
import {
  AISettingsModal,
  CreateChannelModal,
  ProfileModal,
} from './components/Modals';
import { LoginPage, type AuthSession } from './components/LoginPage';

const STORAGE_AI_KEY = 'aether:aiConfig';
const STORAGE_PROFILE_KEY = 'aether:profile';
const STORAGE_AUTH_KEY = 'aether:authSession';

function loadSavedAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(STORAGE_AI_KEY);
    if (raw) return JSON.parse(raw) as AIConfig;
  } catch {
    // Ignore storage error
  }
  return {
    provider: 'demo',
    model: 'aether-local-1.0',
    persona: 'copilot',
    temperature: 0.6,
  };
}

function loadSavedProfile(): {
  id?: string;
  name: string;
  role: string;
  avatarColor?: string;
} | null {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage error
  }
  return null;
}

function loadSavedAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_AUTH_KEY);
    if (raw) return JSON.parse(raw) as AuthSession;
  } catch {
    // Ignore storage error
  }
  return null;
}

export default function App() {
  const socketRef = useRef<TypedSocket | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const [authSession, setAuthSession] = useState<AuthSession | null>(
    loadSavedAuthSession
  );

  const [connected, setConnected] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string>('ch-general');
  const [messagesByChannel, setMessagesByChannel] = useState<
    Record<string, Message[]>
  >({});
  const [unreadByChannel, setUnreadByChannel] = useState<Record<string, number>>(
    {}
  );
  const [onlineUsers, setOnlineUsers] = useState<UserProfile[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, TypingState[]>>(
    {}
  );
  const [suggestionsByChannel, setSuggestionsByChannel] = useState<
    Record<string, string[]>
  >({});

  const [aiConfig, setAIConfig] = useState<AIConfig>(loadSavedAIConfig);
  const [configuredProviders, setConfiguredProviders] = useState<AIProvider[]>([
    'demo',
  ]);
  const [askAI, setAskAI] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyReference | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [showRightDrawer, setShowRightDrawer] = useState(true);
  const [showAISettings, setShowAISettings] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetryEvent[]>([]);

  const activeChannelIdRef = useRef(activeChannelId);
  activeChannelIdRef.current = activeChannelId;

  const pushTelemetry = (event: string, detail: string) => {
    setTelemetry((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        event,
        detail,
        timestamp: Date.now(),
      },
      ...prev.slice(0, 39),
    ]);
  };

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  // Socket lifecycle (only active when signed in)
  useEffect(() => {
    if (!authSession) return;

    const socket = createAetherSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      pushTelemetry('socket:connect', `id=${socket.id}`);
      const saved = loadSavedProfile();
      const identityPayload = {
        id: authSession.id,
        name: saved?.name || authSession.name,
        role: saved?.role || authSession.role,
        avatarColor: saved?.avatarColor || authSession.avatarColor,
        avatarUrl: authSession.avatarUrl,
        email: authSession.email,
        authProvider: authSession.authProvider,
      };
      socket.emit('user:identify', identityPayload, (res) => {
        if (res.ok && res.user) setCurrentUser(res.user);
      });
      socket.emit('ping:latency', Date.now());
    });

    socket.on('disconnect', (reason) => {
      setConnected(false);
      pushTelemetry('socket:disconnect', reason);
    });

    socket.on('pong:latency', (sentAt) => {
      setLatencyMs(Math.max(1, Date.now() - sentAt));
    });

    socket.on('session:ready', (payload) => {
      setCurrentUser((prev) => prev ?? payload.user);
      setChannels(payload.channels);
      setOnlineUsers(payload.onlineUsers);
      setConfiguredProviders(payload.serverAIStatus.configuredProviders);
      pushTelemetry(
        'session:ready',
        `${payload.channels.length} channels · ${payload.onlineUsers.length} online`
      );
    });

    socket.on('presence:update', (users) => {
      setOnlineUsers(users);
      pushTelemetry('presence:update', `${users.length} online`);
    });

    socket.on('channel:history', ({ channelId, messages }) => {
      setMessagesByChannel((prev) => ({ ...prev, [channelId]: messages }));
      pushTelemetry('channel:history', `${channelId} (${messages.length} msgs)`);
    });

    socket.on('channel:created', (channel) => {
      setChannels((prev) =>
        prev.some((c) => c.id === channel.id) ? prev : [...prev, channel]
      );
      pushTelemetry('channel:created', `#${channel.slug}`);
    });

    socket.on('channel:updated', (channel) => {
      setChannels((prev) =>
        prev.map((c) => (c.id === channel.id ? channel : c))
      );
    });

    socket.on('message:new', (message) => {
      setMessagesByChannel((prev) => {
        const list = prev[message.channelId] ?? [];
        if (list.some((m) => m.id === message.id)) return prev;
        return { ...prev, [message.channelId]: [...list, message] };
      });
      if (message.channelId !== activeChannelIdRef.current) {
        setUnreadByChannel((prev) => ({
          ...prev,
          [message.channelId]: (prev[message.channelId] ?? 0) + 1,
        }));
      }
      pushTelemetry(
        'message:new',
        `${message.authorName} → ${message.channelId}`
      );
    });

    socket.on('message:updated', (updated) => {
      setMessagesByChannel((prev) => ({
        ...prev,
        [updated.channelId]: (prev[updated.channelId] ?? []).map((m) =>
          m.id === updated.id ? updated : m
        ),
      }));
    });

    socket.on('message:deleted', ({ channelId, messageId }) => {
      setMessagesByChannel((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).filter((m) => m.id !== messageId),
      }));
    });

    socket.on('typing:update', (state) => {
      setTypingUsers((prev) => {
        const existing = (prev[state.channelId] ?? []).filter(
          (t) => t.userId !== state.userId
        );
        return {
          ...prev,
          [state.channelId]: state.isTyping ? [...existing, state] : existing,
        };
      });
    });

    socket.on('ai:stream:start', (payload) => {
      const personaMeta = AI_PERSONAS[payload.persona];
      const streamMsg: Message = {
        id: payload.messageId,
        channelId: payload.channelId,
        authorId: 'ai-aether',
        authorName: 'Aether AI',
        authorRole: personaMeta.label,
        authorColor: personaMeta.badgeColor,
        isAI: true,
        aiMeta: {
          provider: payload.provider,
          model: payload.model,
          persona: payload.persona,
          status: 'streaming',
        },
        content: '',
        replyTo: payload.replyTo,
        reactions: [],
        createdAt: payload.createdAt,
      };
      setMessagesByChannel((prev) => {
        const list = prev[payload.channelId] ?? [];
        if (list.some((m) => m.id === payload.messageId)) return prev;
        return { ...prev, [payload.channelId]: [...list, streamMsg] };
      });
      pushTelemetry(
        'ai:stream:start',
        `${payload.provider}/${payload.model}`
      );
    });

    socket.on('ai:stream:chunk', ({ channelId, messageId, chunk }) => {
      setMessagesByChannel((prev) => ({
        ...prev,
        [channelId]: (prev[channelId] ?? []).map((m) =>
          m.id === messageId ? { ...m, content: m.content + chunk } : m
        ),
      }));
    });

    socket.on(
      'ai:stream:end',
      ({ channelId, messageId, status, latencyMs: aiLat, tokensApprox }) => {
        setMessagesByChannel((prev) => ({
          ...prev,
          [channelId]: (prev[channelId] ?? []).map((m) =>
            m.id === messageId && m.aiMeta
              ? {
                  ...m,
                  aiMeta: {
                    ...m.aiMeta,
                    status,
                    latencyMs: aiLat,
                    tokensApprox,
                  },
                }
              : m
          ),
        }));
        pushTelemetry(
          'ai:stream:end',
          `${status} · ${aiLat}ms · ~${tokensApprox} tok`
        );
      }
    );

    socket.on('ai:suggestions', ({ channelId, suggestions }) => {
      setSuggestionsByChannel((prev) => ({ ...prev, [channelId]: suggestions }));
    });

    const pingInterval = window.setInterval(() => {
      if (socket.connected) {
        socket.emit('ping:latency', Date.now());
      }
    }, 5000);

    return () => {
      window.clearInterval(pingInterval);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [authSession]);

  const activeChannel = useMemo(
    () =>
      channels.find((c) => c.id === activeChannelId) ?? {
        id: 'ch-general',
        slug: 'general',
        name: 'general',
        description: 'Team-wide realtime workspace & @ai collaboration',
        type: 'public' as const,
        aiPersona: 'copilot' as const,
        createdAt: Date.now(),
      },
    [channels, activeChannelId]
  );

  const channelMessages = useMemo(() => {
    const list = messagesByChannel[activeChannelId] ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.authorName.toLowerCase().includes(q) ||
        m.attachment?.filename.toLowerCase().includes(q)
    );
  }, [messagesByChannel, activeChannelId, searchQuery]);

  // Auto-scroll on new messages / chunks
  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [channelMessages.length, channelMessages[channelMessages.length - 1]?.content]);

  const handleSelectChannel = (channelId: string) => {
    setActiveChannelId(channelId);
    setUnreadByChannel((prev) => ({ ...prev, [channelId]: 0 }));
    setReplyTo(null);
    setShowMobileSidebar(false);
    socketRef.current?.emit('channel:join', channelId);
  };

  const handleSendMessage = (payload: {
    content: string;
    invokeAI: boolean;
    attachment?: CodeAttachment;
  }) => {
    socketRef.current?.emit('message:send', {
      channelId: activeChannelId,
      content: payload.content,
      invokeAI: payload.invokeAI,
      attachment: payload.attachment,
      replyTo: replyTo ?? undefined,
      aiConfig: {
        ...aiConfig,
        persona: activeChannel.aiPersona,
      },
    });
    setReplyTo(null);
  };

  const handleSaveAIConfig = (next: AIConfig) => {
    setAIConfig(next);
    try {
      localStorage.setItem(STORAGE_AI_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleSaveProfile = (profile: {
    name: string;
    role: string;
    avatarColor: string;
  }) => {
    const payload = { ...profile, id: currentUser?.id };
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage error
    }
    socketRef.current?.emit('user:identify', payload, (res) => {
      if (res.ok && res.user) {
        setCurrentUser(res.user);
      }
    });
  };

  const handleCreateChannel = (payload: CreateChannelPayload) => {
    socketRef.current?.emit('channel:create', payload, (res) => {
      if (res.ok && res.channel) {
        setChannels((prev) =>
          prev.some((c) => c.id === res.channel!.id)
            ? prev
            : [...prev, res.channel!]
        );
        handleSelectChannel(res.channel.id);
      }
    });
  };

  const activeTyping = (typingUsers[activeChannelId] ?? []).filter(
    (t) => t.userId !== currentUser?.id
  );

  const activePersona = AI_PERSONAS[activeChannel.aiPersona];

  const handleAuthenticated = (session: AuthSession) => {
    try {
      localStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(session));
      localStorage.setItem(
        STORAGE_PROFILE_KEY,
        JSON.stringify({
          id: session.id,
          name: session.name,
          role: session.role,
          avatarColor: session.avatarColor,
        })
      );
    } catch {
      // Ignore storage error
    }
    setAuthSession(session);
  };

  const handleSignOut = () => {
    try {
      localStorage.removeItem(STORAGE_AUTH_KEY);
      localStorage.removeItem(STORAGE_PROFILE_KEY);
    } catch {
      // Ignore storage error
    }
    socketRef.current?.disconnect();
    socketRef.current = null;
    setCurrentUser(null);
    setConnected(false);
    setAuthSession(null);
  };

  if (!authSession) {
    return <LoginPage onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Subtle Ambient Background Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 overflow-hidden opacity-45"
      >
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute top-1/3 right-1/5 h-80 w-80 rounded-full bg-cyan-500/15 blur-[130px]" />
      </div>

      {/* Desktop Left Sidebar */}
      <div className="relative z-10 hidden md:flex">
        <Sidebar
          channels={channels}
          activeChannelId={activeChannelId}
          unreadByChannel={unreadByChannel}
          onlineUsers={onlineUsers}
          currentUser={currentUser}
          connected={connected}
          latencyMs={latencyMs}
          aiConfig={aiConfig}
          onSelectChannel={handleSelectChannel}
          onOpenCreateChannel={() => setShowCreateChannel(true)}
          onOpenAISettings={() => setShowAISettings(true)}
          onOpenProfile={() => setShowProfileModal(true)}
          onSignOut={handleSignOut}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {showMobileSidebar && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setShowMobileSidebar(false)}
          />
          <div className="relative z-10 flex h-full">
            <Sidebar
              channels={channels}
              activeChannelId={activeChannelId}
              unreadByChannel={unreadByChannel}
              onlineUsers={onlineUsers}
              currentUser={currentUser}
              connected={connected}
              latencyMs={latencyMs}
              aiConfig={aiConfig}
              onSelectChannel={handleSelectChannel}
              onOpenCreateChannel={() => setShowCreateChannel(true)}
              onOpenAISettings={() => setShowAISettings(true)}
              onOpenProfile={() => setShowProfileModal(true)}
              onSignOut={handleSignOut}
            />
          </div>
        </div>
      )}

      {/* Main Center Chat Stage */}
      <main className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Channel Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/75 px-4 py-3 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowMobileSidebar(true)}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {activeChannel.type === 'ai-direct' ? (
                <Bot className="h-4 w-4 text-cyan-400" />
              ) : (
                <Hash className="h-4 w-4 text-indigo-400" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[15px] font-semibold tracking-tight">
                  {activeChannel.type === 'ai-direct'
                    ? activeChannel.name
                    : `#${activeChannel.slug}`}
                </h1>
                <span
                  className="hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium sm:inline-flex"
                  style={{
                    backgroundColor: `${activePersona.badgeColor}20`,
                    color: activePersona.badgeColor,
                  }}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  {activePersona.label}
                </span>
              </div>
              <p className="truncate text-[11.5px] text-[var(--text-muted)]">
                {activeChannel.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Search Input */}
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search thread..."
                className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pr-7 pl-8 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:w-52 focus:border-indigo-500/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAISettings(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)] transition hover:border-indigo-500/40 hover:text-[var(--text-primary)] lg:inline-flex"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {aiConfig.model}
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              title="Toggle light/dark theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowRightDrawer((v) => !v)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              title="Toggle Copilot & Telemetry drawer"
            >
              {showRightDrawer ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
          <div className="mx-auto flex max-w-4xl flex-col gap-2">
            {channelMessages.length === 0 ? (
              <div className="my-16 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center">
                <Sparkles className="mb-2 h-6 w-6 text-indigo-400" />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {searchQuery
                    ? 'No messages match your filter'
                    : 'Start the conversation'}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Mention @ai, use /summarize, or attach a code snippet below.
                </p>
              </div>
            ) : (
              channelMessages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  currentUserId={currentUser?.id ?? ''}
                  onReply={(m) =>
                    setReplyTo({
                      messageId: m.id,
                      authorName: m.authorName,
                      preview: m.content.slice(0, 80),
                    })
                  }
                  onReact={(messageId, emoji) =>
                    socketRef.current?.emit('message:react', {
                      channelId: activeChannelId,
                      messageId,
                      emoji,
                    })
                  }
                  onDelete={(messageId) =>
                    socketRef.current?.emit('message:delete', {
                      channelId: activeChannelId,
                      messageId,
                    })
                  }
                  onStopStream={(messageId) =>
                    socketRef.current?.emit('ai:stop', {
                      channelId: activeChannelId,
                      messageId,
                    })
                  }
                />
              ))
            )}
            <div ref={feedEndRef} />
          </div>
        </div>

        {/* Typing Indicator Bar */}
        {activeTyping.length > 0 && (
          <div className="mx-auto w-full max-w-4xl px-6 pb-1 text-xs text-[var(--text-muted)]">
            <span className="font-medium text-indigo-400">
              {activeTyping.map((t) => t.userName).join(', ')}
            </span>{' '}
            {activeTyping.length === 1 ? 'is' : 'are'} typing…
          </div>
        )}

        {/* Composer */}
        <div className="mx-auto w-full max-w-4xl">
          <Composer
            channelName={
              activeChannel.type === 'ai-direct'
                ? activeChannel.name
                : activeChannel.slug
            }
            isAIDirect={activeChannel.type === 'ai-direct'}
            askAI={askAI}
            replyTo={replyTo}
            suggestions={suggestionsByChannel[activeChannelId] ?? []}
            onToggleAskAI={() => setAskAI((v) => !v)}
            onClearReply={() => setReplyTo(null)}
            onTyping={(isTyping) =>
              socketRef.current?.emit('typing:set', {
                channelId: activeChannelId,
                isTyping,
              })
            }
            onSend={handleSendMessage}
          />
        </div>
      </main>

      {/* Right Context & Telemetry Drawer */}
      {showRightDrawer && (
        <div className="relative z-10 hidden lg:flex">
          <RightDrawer
            channel={activeChannel}
            onlineUsers={onlineUsers}
            aiConfig={aiConfig}
            connected={connected}
            latencyMs={latencyMs}
            telemetry={telemetry}
            onChangePersona={(persona: AIPersona) =>
              socketRef.current?.emit('channel:updatePersona', {
                channelId: activeChannelId,
                persona,
              })
            }
            onSummarizeChannel={() =>
              socketRef.current?.emit('ai:summarize', {
                channelId: activeChannelId,
                aiConfig: {
                  ...aiConfig,
                  persona: activeChannel.aiPersona,
                },
              })
            }
            onClose={() => setShowRightDrawer(false)}
          />
        </div>
      )}

      {/* Modals */}
      {showAISettings && (
        <AISettingsModal
          config={aiConfig}
          configuredProviders={configuredProviders}
          onSave={handleSaveAIConfig}
          onClose={() => setShowAISettings(false)}
        />
      )}

      {showProfileModal && currentUser && (
        <ProfileModal
          user={currentUser}
          onSave={handleSaveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {showCreateChannel && (
        <CreateChannelModal
          onCreate={handleCreateChannel}
          onClose={() => setShowCreateChannel(false)}
        />
      )}
    </div>
  );
}
