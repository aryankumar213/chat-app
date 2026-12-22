import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { nanoid } from 'nanoid';
import {
  AI_PERSONAS,
  CreateChannelSchema,
  SendMessageSchema,
  type AIConfig,
  type ClientToServerEvents,
  type Message,
  type ServerToClientEvents,
  type UserProfile,
} from '@aether/shared';
import { chatStore } from './store/chatStore.js';
import {
  generateSmartSuggestions,
  getServerAIStatus,
  resolveAIConfig,
  streamAIResponse,
} from './services/aiService.js';
import {
  signSessionToken,
  verifyGoogleIdToken,
} from './services/authService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const ALLOWED_ORIGINS = CLIENT_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (
    ALLOWED_ORIGINS.includes(origin) ||
    origin === 'http://localhost:5173' ||
    origin === 'http://127.0.0.1:5173'
  ) {
    return true;
  }
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
}

const AVATAR_PALETTE = [
  '#6366f1',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#3b82f6',
];

function pickColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

async function bootstrap() {
  await chatStore.init();

  const app = express();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'aether-server',
      uptimeSec: Math.round(process.uptime()),
      onlineCount: chatStore.listOnlineUsers().length,
      ai: getServerAIStatus(),
    });
  });

  app.get('/api/channels', (_req, res) => {
    res.json({ channels: chatStore.getChannels() });
  });

  app.get('/api/auth/config', (_req, res) => {
    res.json({
      googleClientId:
        process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || null,
    });
  });

  app.post('/api/auth/google', async (req, res) => {
    try {
      const credential =
        typeof req.body?.credential === 'string' ? req.body.credential : '';
      const googleUser = await verifyGoogleIdToken(credential);
      const token = signSessionToken(googleUser);
      res.json({
        ok: true,
        token,
        user: {
          ...googleUser,
          role: 'Google Member',
          avatarColor: pickColor(googleUser.email),
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google authentication failed';
      res.status(401).json({ ok: false, error: message });
    }
  });

  // Serve built frontend in production if present
  const webDist = path.resolve(__dirname, '../../web/dist');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    },
  });

  const activeStreams = new Map<string, AbortController>();

  async function triggerAIStream(params: {
    channelId: string;
    prompt: string;
    replyTo?: Message['replyTo'];
    aiOverride?: Partial<AIConfig>;
  }) {
    const channel = chatStore.getChannel(params.channelId);
    if (!channel) return;

    const config = resolveAIConfig(channel.aiPersona, params.aiOverride);
    const personaMeta = AI_PERSONAS[config.persona];
    const messageId = `msg-ai-${nanoid(10)}`;
    const createdAt = Date.now();
    const startPerf = performance.now();

    const aiMessage: Message = {
      id: messageId,
      channelId: channel.id,
      authorId: 'ai-aether',
      authorName: 'Aether AI',
      authorRole: personaMeta.label,
      authorColor: personaMeta.badgeColor,
      isAI: true,
      aiMeta: {
        provider: config.provider,
        model: config.model,
        persona: config.persona,
        status: 'streaming',
      },
      content: '',
      replyTo: params.replyTo,
      reactions: [],
      createdAt,
    };

    chatStore.addMessage(aiMessage);

    io.to(channel.id).emit('ai:stream:start', {
      messageId,
      channelId: channel.id,
      provider: config.provider,
      model: config.model,
      persona: config.persona,
      replyTo: params.replyTo,
      createdAt,
    });

    const controller = new AbortController();
    activeStreams.set(messageId, controller);

    let fullContent = '';
    let status: 'complete' | 'stopped' | 'error' = 'complete';
    let errorMessage: string | undefined;

    try {
      await streamAIResponse({
        prompt: params.prompt,
        history: chatStore.getMessages(channel.id),
        config,
        signal: controller.signal,
        onChunk: (chunk) => {
          fullContent += chunk;
          io.to(channel.id).emit('ai:stream:chunk', {
            messageId,
            channelId: channel.id,
            chunk,
          });
        },
      });
      if (controller.signal.aborted) {
        status = 'stopped';
      }
    } catch (err) {
      if (controller.signal.aborted) {
        status = 'stopped';
      } else {
        status = 'error';
        errorMessage = err instanceof Error ? err.message : 'AI streaming failed';
        if (!fullContent) {
          fullContent = `> **AI Stream Error (${config.provider})**: ${errorMessage}`;
          io.to(channel.id).emit('ai:stream:chunk', {
            messageId,
            channelId: channel.id,
            chunk: fullContent,
          });
        }
      }
    } finally {
      activeStreams.delete(messageId);
      const latencyMs = Math.round(performance.now() - startPerf);
      const tokensApprox = Math.max(1, Math.round(fullContent.length / 4));

      chatStore.updateMessage(channel.id, messageId, (msg) => {
        msg.content = fullContent;
        if (msg.aiMeta) {
          msg.aiMeta.status = status;
          msg.aiMeta.latencyMs = latencyMs;
          msg.aiMeta.tokensApprox = tokensApprox;
        }
      });

      io.to(channel.id).emit('ai:stream:end', {
        messageId,
        channelId: channel.id,
        status,
        latencyMs,
        tokensApprox,
        errorMessage,
      });

      io.to(channel.id).emit('ai:suggestions', {
        channelId: channel.id,
        suggestions: generateSmartSuggestions(chatStore.getMessages(channel.id)),
      });
    }
  }

  io.on('connection', (socket) => {
    const defaultUser: UserProfile = {
      id: `user-${nanoid(6)}`,
      name: `Dev-${socket.id.slice(0, 4)}`,
      role: 'Full-Stack Dev',
      avatarColor: pickColor(socket.id),
      status: 'online',
      lastSeenAt: Date.now(),
    };

    chatStore.upsertOnlineUser(socket.id, defaultUser);
    socket.join('ch-general');

    socket.emit('session:ready', {
      user: defaultUser,
      channels: chatStore.getChannels(),
      onlineUsers: chatStore.listOnlineUsers(),
      serverAIStatus: getServerAIStatus(),
    });
    socket.emit('channel:history', {
      channelId: 'ch-general',
      messages: chatStore.getMessages('ch-general'),
    });
    io.emit('presence:update', chatStore.listOnlineUsers());

    socket.on('user:identify', (profile, ack) => {
      const cleanName = profile.name?.trim().slice(0, 32);
      if (!cleanName) {
        ack?.({ ok: false, error: 'Display name is required' });
        return;
      }
      const current = chatStore.getOnlineUser(socket.id) ?? defaultUser;
      const updated: UserProfile = {
        ...current,
        id: profile.id?.trim() || current.id,
        name: cleanName,
        role: profile.role?.trim().slice(0, 32) || current.role,
        avatarColor: profile.avatarColor || pickColor(cleanName),
        avatarUrl: profile.avatarUrl ?? current.avatarUrl,
        email: profile.email ?? current.email,
        authProvider: profile.authProvider ?? current.authProvider,
        lastSeenAt: Date.now(),
      };
      chatStore.upsertOnlineUser(socket.id, updated);
      io.emit('presence:update', chatStore.listOnlineUsers());
      ack?.({ ok: true, user: updated });
    });

    socket.on('channel:join', (channelId) => {
      const channel = chatStore.getChannel(channelId);
      if (!channel) return;
      socket.join(channelId);
      socket.emit('channel:history', {
        channelId,
        messages: chatStore.getMessages(channelId),
      });
      socket.emit('ai:suggestions', {
        channelId,
        suggestions: generateSmartSuggestions(chatStore.getMessages(channelId)),
      });
    });

    socket.on('channel:create', (payload, ack) => {
      const parsed = CreateChannelSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Invalid channel configuration' });
        return;
      }
      const channel = chatStore.createChannel(parsed.data);
      io.emit('channel:created', channel);
      socket.join(channel.id);
      socket.emit('channel:history', {
        channelId: channel.id,
        messages: chatStore.getMessages(channel.id),
      });
      ack?.({ ok: true, channel });
    });

    socket.on('channel:updatePersona', ({ channelId, persona }) => {
      const updated = chatStore.updateChannelPersona(channelId, persona);
      if (updated) {
        io.emit('channel:updated', updated);
      }
    });

    socket.on('message:send', (payload, ack) => {
      const parsed = SendMessageSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Message failed validation' });
        return;
      }

      const data = parsed.data;
      const channel = chatStore.getChannel(data.channelId);
      if (!channel) {
        ack?.({ ok: false, error: 'Channel not found' });
        return;
      }

      const sender = chatStore.getOnlineUser(socket.id) ?? defaultUser;
      const message: Message = {
        id: `msg-${nanoid(10)}`,
        channelId: channel.id,
        authorId: sender.id,
        authorName: sender.name,
        authorRole: sender.role,
        authorColor: sender.avatarColor,
        authorAvatarUrl: sender.avatarUrl,
        isAI: false,
        content: data.content,
        attachment: data.attachment,
        replyTo: data.replyTo,
        reactions: [],
        createdAt: Date.now(),
      };

      chatStore.addMessage(message);
      io.to(channel.id).emit('message:new', message);
      ack?.({ ok: true, messageId: message.id });

      const shouldInvokeAI =
        channel.type === 'ai-direct' ||
        Boolean(data.invokeAI) ||
        /@ai\b/i.test(data.content) ||
        /^\/(summarize|review|explain|brainstorm)\b/i.test(data.content.trim());

      if (shouldInvokeAI) {
        void triggerAIStream({
          channelId: channel.id,
          prompt: data.content,
          replyTo: {
            messageId: message.id,
            authorName: sender.name,
            preview: data.content.slice(0, 90),
          },
          aiOverride: data.aiConfig,
        });
      } else {
        io.to(channel.id).emit('ai:suggestions', {
          channelId: channel.id,
          suggestions: generateSmartSuggestions(chatStore.getMessages(channel.id)),
        });
      }
    });

    socket.on('message:react', ({ channelId, messageId, emoji }) => {
      const user = chatStore.getOnlineUser(socket.id) ?? defaultUser;
      const updated = chatStore.toggleReaction(channelId, messageId, emoji, user.id);
      if (updated) {
        io.to(channelId).emit('message:updated', updated);
      }
    });

    socket.on('message:delete', ({ channelId, messageId }) => {
      const deleted = chatStore.deleteMessage(channelId, messageId);
      if (deleted) {
        io.to(channelId).emit('message:deleted', { channelId, messageId });
      }
    });

    socket.on('typing:set', ({ channelId, isTyping }) => {
      const user = chatStore.getOnlineUser(socket.id) ?? defaultUser;
      socket.to(channelId).emit('typing:update', {
        channelId,
        userId: user.id,
        userName: user.name,
        isTyping,
      });
    });

    socket.on('ai:stop', ({ messageId }) => {
      const controller = activeStreams.get(messageId);
      if (controller) {
        controller.abort();
      }
    });

    socket.on('ai:summarize', ({ channelId, aiConfig }) => {
      void triggerAIStream({
        channelId,
        prompt: '/summarize Please summarize the recent conversation and key action items.',
        aiOverride: aiConfig,
      });
    });

    socket.on('ai:suggest', ({ channelId }) => {
      socket.emit('ai:suggestions', {
        channelId,
        suggestions: generateSmartSuggestions(chatStore.getMessages(channelId)),
      });
    });

    socket.on('ping:latency', (clientTimestamp) => {
      socket.emit('pong:latency', clientTimestamp);
    });

    socket.on('disconnect', () => {
      chatStore.removeOnlineUser(socket.id);
      io.emit('presence:update', chatStore.listOnlineUsers());
    });
  });

  server.listen(PORT, () => {
    console.log(`[Aether Server] Realtime WebSocket & API listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Aether Server] Fatal startup error:', err);
  process.exit(1);
});
