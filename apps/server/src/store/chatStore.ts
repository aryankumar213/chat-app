import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nanoid } from 'nanoid';
import type { AIPersona, Channel, Message, UserProfile } from '@aether/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

interface PersistedState {
  channels: Channel[];
  messagesByChannel: Record<string, Message[]>;
}

function buildSeedState(): PersistedState {
  const now = Date.now();

  const channels: Channel[] = [
    {
      id: 'ch-general',
      slug: 'general',
      name: 'general',
      description: 'Team-wide realtime workspace & @ai collaboration',
      type: 'public',
      aiPersona: 'copilot',
      createdAt: now - 1000 * 60 * 120,
    },
    {
      id: 'ch-engineering',
      slug: 'engineering',
      name: 'engineering',
      description: 'Architecture, TypeScript, APIs & code reviews',
      type: 'public',
      aiPersona: 'architect',
      createdAt: now - 1000 * 60 * 90,
    },
    {
      id: 'ch-design',
      slug: 'design-system',
      name: 'design-system',
      description: 'UI craft, Tailwind tokens, motion & accessibility',
      type: 'public',
      aiPersona: 'designer',
      createdAt: now - 1000 * 60 * 60,
    },
    {
      id: 'ch-ai-direct',
      slug: 'aether-ai',
      name: 'Aether AI',
      description: 'Direct 1:1 streaming thread with your AI Copilot',
      type: 'ai-direct',
      aiPersona: 'copilot',
      createdAt: now - 1000 * 60 * 30,
    },
  ];

  const messagesByChannel: Record<string, Message[]> = {
    'ch-general': [
      {
        id: 'msg-seed-1',
        channelId: 'ch-general',
        authorId: 'user-maya',
        authorName: 'Maya Lin',
        authorRole: 'Staff Frontend',
        authorColor: '#06b6d4',
        isAI: false,
        content:
          'Welcome to **Aether**! Mention `@ai` in any channel—or toggle **Ask AI** in the composer—to stream answers directly into the shared feed for everyone in the room.',
        reactions: [
          { emoji: '🚀', userIds: ['user-devon'] },
          { emoji: '✨', userIds: ['user-maya'] },
        ],
        createdAt: now - 1000 * 60 * 22,
      },
      {
        id: 'msg-seed-2',
        channelId: 'ch-general',
        authorId: 'user-devon',
        authorName: 'Devon Park',
        authorRole: 'Full-Stack Dev',
        authorColor: '#8b5cf6',
        isAI: false,
        content:
          '@ai give us a quick checklist for keeping WebSocket + AI streaming resilient in production.',
        reactions: [{ emoji: '🧠', userIds: ['user-maya'] }],
        createdAt: now - 1000 * 60 * 18,
      },
      {
        id: 'msg-seed-3',
        channelId: 'ch-general',
        authorId: 'ai-aether',
        authorName: 'Aether AI',
        authorRole: 'Aether Copilot',
        authorColor: '#6366f1',
        isAI: true,
        aiMeta: {
          provider: 'demo',
          model: 'aether-local-1.0',
          persona: 'copilot',
          latencyMs: 380,
          tokensApprox: 96,
          status: 'complete',
        },
        content: `Here is a crisp production checklist for **WebSocket + Streaming AI**:

- **Typed Event Contracts**: Share Zod schemas & Socket.IO event interfaces between client and server (\`@aether/shared\`).
- **Stream Cancellation**: Bind an \`AbortController\` per active \`messageId\` so users can halt generation mid-stream.
- **Backpressure & Ordering**: Emit \`ai:stream:start\` → incremental \`ai:stream:chunk\` → terminal \`ai:stream:end\` with latency telemetry.
- **Graceful Fallbacks**: Support live provider switching (Gemini, OpenAI, Groq, Ollama) with zero-downtime error boundaries.`,
        reactions: [{ emoji: '🔥', userIds: ['user-devon', 'user-maya'] }],
        createdAt: now - 1000 * 60 * 17,
      },
    ],
    'ch-engineering': [
      {
        id: 'msg-seed-4',
        channelId: 'ch-engineering',
        authorId: 'user-devon',
        authorName: 'Devon Park',
        authorRole: 'Full-Stack Dev',
        authorColor: '#8b5cf6',
        isAI: false,
        content:
          'Testing our shared Socket.IO event contract and Zod payload validation. Feel free to attach a code snippet or use `/review` with `@ai`.',
        attachment: {
          filename: 'rateLimiter.ts',
          language: 'typescript',
          code: `export function createTokenBucket(capacity: number, refillPerSec: number) {
  let tokens = capacity;
  let lastRefill = Date.now();

  return function consume(cost = 1): boolean {
    const now = Date.now();
    tokens = Math.min(capacity, tokens + ((now - lastRefill) / 1000) * refillPerSec);
    lastRefill = now;
    if (tokens < cost) return false;
    tokens -= cost;
    return true;
  };
}`,
        },
        reactions: [{ emoji: '👍', userIds: ['user-maya'] }],
        createdAt: now - 1000 * 60 * 12,
      },
    ],
    'ch-design': [
      {
        id: 'msg-seed-5',
        channelId: 'ch-design',
        authorId: 'user-maya',
        authorName: 'Maya Lin',
        authorRole: 'Staff Frontend',
        authorColor: '#06b6d4',
        isAI: false,
        content:
          'Obsidian slate surfaces with hairline `1px` borders, `JetBrains Mono` for telemetry & code, and fluid Framer Motion transitions. Switch themes anytime from the header.',
        reactions: [{ emoji: '❤️', userIds: ['user-devon'] }],
        createdAt: now - 1000 * 60 * 8,
      },
    ],
    'ch-ai-direct': [
      {
        id: 'msg-seed-6',
        channelId: 'ch-ai-direct',
        authorId: 'ai-aether',
        authorName: 'Aether AI',
        authorRole: 'Aether Copilot',
        authorColor: '#6366f1',
        isAI: true,
        aiMeta: {
          provider: 'demo',
          model: 'aether-local-1.0',
          persona: 'copilot',
          latencyMs: 120,
          tokensApprox: 48,
          status: 'complete',
        },
        content:
          'Hey! Every message you send here streams directly to **Aether AI**—no `@ai` mention needed. Pick a persona in the header or plug in your own **Gemini / OpenAI / Groq / Ollama** key in **AI Settings**.',
        reactions: [],
        createdAt: now - 1000 * 60 * 5,
      },
    ],
  };

  return { channels, messagesByChannel };
}

class ChatStore {
  private state: PersistedState = buildSeedState();
  private onlineUsers = new Map<string, UserProfile>();
  private persistTimer: NodeJS.Timeout | null = null;
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      const raw = await fs.readFile(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedState;
      if (Array.isArray(parsed.channels) && parsed.channels.length > 0) {
        this.state = parsed;
      }
    } catch {
      await this.flush();
    }
    this.initialized = true;
  }

  private schedulePersist(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => {
      void this.flush();
    }, 300);
  }

  async flush(): Promise<void> {
    try {
      const tmpPath = `${STORE_PATH}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
      await fs.rename(tmpPath, STORE_PATH);
    } catch (err) {
      console.error('[ChatStore] Failed to persist state:', err);
    }
  }

  getChannels(): Channel[] {
    return this.state.channels;
  }

  getChannel(channelId: string): Channel | undefined {
    return this.state.channels.find((c) => c.id === channelId);
  }

  createChannel(input: {
    name: string;
    description: string;
    type: 'public' | 'ai-direct';
    aiPersona: AIPersona;
  }): Channel {
    const slug = input.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `room-${nanoid(4)}`;

    const channel: Channel = {
      id: `ch-${nanoid(8)}`,
      slug,
      name: input.name.trim(),
      description: input.description.trim() || 'Collaborative realtime channel',
      type: input.type,
      aiPersona: input.aiPersona,
      createdAt: Date.now(),
    };

    this.state.channels.push(channel);
    this.state.messagesByChannel[channel.id] = [
      {
        id: `msg-${nanoid(10)}`,
        channelId: channel.id,
        authorId: 'ai-aether',
        authorName: 'Aether AI',
        authorRole: 'Channel Host',
        authorColor: '#6366f1',
        isAI: true,
        aiMeta: {
          provider: 'demo',
          model: 'aether-local-1.0',
          persona: channel.aiPersona,
          latencyMs: 60,
          tokensApprox: 28,
          status: 'complete',
        },
        content:
          channel.type === 'ai-direct'
            ? `Started a direct AI thread in **${channel.name}**. Ask anything or attach code snippets below.`
            : `Channel **#${channel.slug}** created. Mention \`@ai\` anytime to bring AI into the conversation.`,
        reactions: [],
        createdAt: Date.now(),
      },
    ];
    this.schedulePersist();
    return channel;
  }

  updateChannelPersona(channelId: string, persona: AIPersona): Channel | undefined {
    const channel = this.getChannel(channelId);
    if (!channel) return undefined;
    channel.aiPersona = persona;
    this.schedulePersist();
    return channel;
  }

  getMessages(channelId: string): Message[] {
    return this.state.messagesByChannel[channelId] ?? [];
  }

  addMessage(message: Message): Message {
    if (!this.state.messagesByChannel[message.channelId]) {
      this.state.messagesByChannel[message.channelId] = [];
    }
    const list = this.state.messagesByChannel[message.channelId];
    list.push(message);
    if (list.length > 400) {
      this.state.messagesByChannel[message.channelId] = list.slice(-400);
    }
    this.schedulePersist();
    return message;
  }

  updateMessage(channelId: string, messageId: string, updater: (msg: Message) => void): Message | undefined {
    const list = this.state.messagesByChannel[channelId];
    if (!list) return undefined;
    const msg = list.find((m) => m.id === messageId);
    if (!msg) return undefined;
    updater(msg);
    this.schedulePersist();
    return msg;
  }

  toggleReaction(channelId: string, messageId: string, emoji: string, userId: string): Message | undefined {
    return this.updateMessage(channelId, messageId, (msg) => {
      const existing = msg.reactions.find((r) => r.emoji === emoji);
      if (!existing) {
        msg.reactions.push({ emoji, userIds: [userId] });
        return;
      }
      if (existing.userIds.includes(userId)) {
        existing.userIds = existing.userIds.filter((id) => id !== userId);
        if (existing.userIds.length === 0) {
          msg.reactions = msg.reactions.filter((r) => r.emoji !== emoji);
        }
      } else {
        existing.userIds.push(userId);
      }
    });
  }

  deleteMessage(channelId: string, messageId: string): boolean {
    const list = this.state.messagesByChannel[channelId];
    if (!list) return false;
    const prevLen = list.length;
    this.state.messagesByChannel[channelId] = list.filter((m) => m.id !== messageId);
    if (this.state.messagesByChannel[channelId].length !== prevLen) {
      this.schedulePersist();
      return true;
    }
    return false;
  }

  upsertOnlineUser(socketId: string, profile: UserProfile): void {
    this.onlineUsers.set(socketId, profile);
  }

  getOnlineUser(socketId: string): UserProfile | undefined {
    return this.onlineUsers.get(socketId);
  }

  removeOnlineUser(socketId: string): UserProfile | undefined {
    const user = this.onlineUsers.get(socketId);
    this.onlineUsers.delete(socketId);
    return user;
  }

  listOnlineUsers(): UserProfile[] {
    const byId = new Map<string, UserProfile>();
    for (const user of this.onlineUsers.values()) {
      byId.set(user.id, user);
    }
    return Array.from(byId.values());
  }
}

export const chatStore = new ChatStore();
