import { z } from 'zod';

export const AIProviderSchema = z.enum(['demo', 'gemini', 'openai', 'groq', 'ollama']);
export type AIProvider = z.infer<typeof AIProviderSchema>;

export const AIPersonaSchema = z.enum([
  'architect',
  'reviewer',
  'designer',
  'copilot',
]);
export type AIPersona = z.infer<typeof AIPersonaSchema>;

export interface UserProfile {
  id: string;
  name: string;
  role: string;
  avatarColor: string;
  avatarUrl?: string;
  email?: string;
  authProvider?: 'google' | 'guest';
  status: 'online' | 'idle' | 'in-ai';
  isAI?: boolean;
  lastSeenAt: number;
}

export interface Reaction {
  emoji: string;
  userIds: string[];
}

export interface ReplyReference {
  messageId: string;
  authorName: string;
  preview: string;
}

export interface CodeAttachment {
  filename: string;
  language: string;
  code: string;
}

export interface Message {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  authorColor: string;
  authorAvatarUrl?: string;
  isAI: boolean;
  aiMeta?: {
    provider: AIProvider;
    model: string;
    persona: AIPersona;
    latencyMs?: number;
    tokensApprox?: number;
    status: 'streaming' | 'complete' | 'stopped' | 'error';
  };
  content: string;
  attachment?: CodeAttachment;
  replyTo?: ReplyReference;
  reactions: Reaction[];
  createdAt: number;
  editedAt?: number;
}

export interface Channel {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: 'public' | 'ai-direct';
  aiPersona: AIPersona;
  pinnedMessageId?: string;
  createdAt: number;
}

export interface AIConfig {
  provider: AIProvider;
  model: string;
  persona: AIPersona;
  apiKey?: string;
  baseUrl?: string;
  temperature?: number;
}

export interface SendMessagePayload {
  channelId: string;
  content: string;
  replyTo?: ReplyReference;
  attachment?: CodeAttachment;
  invokeAI?: boolean;
  aiConfig?: Partial<AIConfig>;
}

export const SendMessageSchema = z.object({
  channelId: z.string().min(1),
  content: z.string().min(1).max(16000),
  replyTo: z
    .object({
      messageId: z.string(),
      authorName: z.string(),
      preview: z.string(),
    })
    .optional(),
  attachment: z
    .object({
      filename: z.string().min(1).max(120),
      language: z.string().min(1).max(40),
      code: z.string().min(1).max(32000),
    })
    .optional(),
  invokeAI: z.boolean().optional(),
  aiConfig: z
    .object({
      provider: AIProviderSchema.optional(),
      model: z.string().optional(),
      persona: AIPersonaSchema.optional(),
      apiKey: z.string().optional(),
      baseUrl: z.string().optional(),
      temperature: z.number().min(0).max(2).optional(),
    })
    .optional(),
});

export const CreateChannelSchema = z.object({
  name: z.string().min(2).max(36),
  description: z.string().max(160).default('Collaborative realtime channel'),
  type: z.enum(['public', 'ai-direct']).default('public'),
  aiPersona: AIPersonaSchema.default('copilot'),
});

export type CreateChannelPayload = z.infer<typeof CreateChannelSchema>;

export interface TypingState {
  channelId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

export interface AIStreamStartPayload {
  messageId: string;
  channelId: string;
  provider: AIProvider;
  model: string;
  persona: AIPersona;
  replyTo?: ReplyReference;
  createdAt: number;
}

export interface AIStreamChunkPayload {
  messageId: string;
  channelId: string;
  chunk: string;
}

export interface AIStreamEndPayload {
  messageId: string;
  channelId: string;
  status: 'complete' | 'stopped' | 'error';
  latencyMs: number;
  tokensApprox: number;
  errorMessage?: string;
}

export interface SmartSuggestionsPayload {
  channelId: string;
  suggestions: string[];
}

export interface ServerToClientEvents {
  'session:ready': (payload: {
    user: UserProfile;
    channels: Channel[];
    onlineUsers: UserProfile[];
    serverAIStatus: {
      defaultProvider: AIProvider;
      defaultModel: string;
      configuredProviders: AIProvider[];
    };
  }) => void;
  'channel:history': (payload: { channelId: string; messages: Message[] }) => void;
  'channel:created': (channel: Channel) => void;
  'channel:updated': (channel: Channel) => void;
  'presence:update': (users: UserProfile[]) => void;
  'message:new': (message: Message) => void;
  'message:updated': (message: Message) => void;
  'message:deleted': (payload: { channelId: string; messageId: string }) => void;
  'typing:update': (payload: TypingState) => void;
  'ai:stream:start': (payload: AIStreamStartPayload) => void;
  'ai:stream:chunk': (payload: AIStreamChunkPayload) => void;
  'ai:stream:end': (payload: AIStreamEndPayload) => void;
  'ai:suggestions': (payload: SmartSuggestionsPayload) => void;
  'pong:latency': (clientTimestamp: number) => void;
  'error:toast': (payload: { message: string }) => void;
}

export interface ClientToServerEvents {
  'user:identify': (
    profile: {
      id?: string;
      name: string;
      role: string;
      avatarColor?: string;
      avatarUrl?: string;
      email?: string;
      authProvider?: 'google' | 'guest';
    },
    ack?: (res: { ok: boolean; user?: UserProfile; error?: string }) => void
  ) => void;
  'channel:join': (channelId: string) => void;
  'channel:create': (
    payload: CreateChannelPayload,
    ack?: (res: { ok: boolean; channel?: Channel; error?: string }) => void
  ) => void;
  'channel:updatePersona': (payload: { channelId: string; persona: AIPersona }) => void;
  'message:send': (
    payload: SendMessagePayload,
    ack?: (res: { ok: boolean; messageId?: string; error?: string }) => void
  ) => void;
  'message:react': (payload: { channelId: string; messageId: string; emoji: string }) => void;
  'message:delete': (payload: { channelId: string; messageId: string }) => void;
  'typing:set': (payload: { channelId: string; isTyping: boolean }) => void;
  'ai:stop': (payload: { channelId: string; messageId: string }) => void;
  'ai:summarize': (payload: { channelId: string; aiConfig?: Partial<AIConfig> }) => void;
  'ai:suggest': (payload: { channelId: string }) => void;
  'ping:latency': (clientTimestamp: number) => void;
}

export const AI_PERSONAS: Record<
  AIPersona,
  {
    id: AIPersona;
    label: string;
    tagline: string;
    systemPrompt: string;
    badgeColor: string;
  }
> = {
  copilot: {
    id: 'copilot',
    label: 'Aether Copilot',
    tagline: 'Balanced, fast engineering & team assistant',
    badgeColor: '#6366f1',
    systemPrompt:
      'You are Aether Copilot, a sharp, concise AI assistant embedded in a realtime developer chat workspace. Use clean markdown, concise explanations, and runnable TypeScript/code examples when helpful.',
  },
  architect: {
    id: 'architect',
    label: 'Systems Architect',
    tagline: 'Distributed systems, APIs, DBs & scalability',
    badgeColor: '#06b6d4',
    systemPrompt:
      'You are a Principal Full-Stack Systems Architect. Focus on scalability, clean API contracts, data modeling, latency, tradeoffs, and production reliability. Format responses with crisp headers and bullet points.',
  },
  reviewer: {
    id: 'reviewer',
    label: 'Code Reviewer',
    tagline: 'Edge cases, security, performance & clean diffs',
    badgeColor: '#f59e0b',
    systemPrompt:
      'You are a Senior Staff Code Reviewer. Spot subtle bugs, race conditions, type safety gaps, security pitfalls, and unnecessary complexity. Provide concrete fixed snippets.',
  },
  designer: {
    id: 'designer',
    label: 'UI/UX Engineer',
    tagline: 'Design systems, motion, accessibility & CSS',
    badgeColor: '#ec4899',
    systemPrompt:
      'You are a Design Engineer specializing in modern web interfaces, Tailwind CSS, micro-interactions, typography, and WCAG accessibility. Give actionable, tasteful design and code guidance.',
  },
};

export const PROVIDER_DEFAULT_MODELS: Record<AIProvider, string[]> = {
  demo: ['aether-local-1.0'],
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
  groq: ['llama-3.3-70b-versatile', 'mixtral-8x7b-32768'],
  ollama: ['llama3.2', 'qwen2.5-coder:7b', 'deepseek-r1:8b'],
};
