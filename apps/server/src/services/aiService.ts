import {
  AI_PERSONAS,
  PROVIDER_DEFAULT_MODELS,
  type AIConfig,
  type AIPersona,
  type AIProvider,
  type Message,
} from '@aether/shared';

export interface StreamAIParams {
  prompt: string;
  history: Message[];
  config: AIConfig;
  signal: AbortSignal;
  onChunk: (chunk: string) => void;
}

export function getServerAIStatus(): {
  defaultProvider: AIProvider;
  defaultModel: string;
  configuredProviders: AIProvider[];
} {
  const configuredProviders: AIProvider[] = ['demo'];
  if (process.env.GEMINI_API_KEY) configuredProviders.push('gemini');
  if (process.env.OPENAI_API_KEY) configuredProviders.push('openai');
  if (process.env.GROQ_API_KEY) configuredProviders.push('groq');
  configuredProviders.push('ollama');

  const envProvider = (process.env.AI_PROVIDER as AIProvider | undefined) ?? 'demo';
  const defaultProvider: AIProvider = configuredProviders.includes(envProvider)
    ? envProvider
    : 'demo';
  const defaultModel =
    process.env.AI_MODEL || PROVIDER_DEFAULT_MODELS[defaultProvider][0];

  return { defaultProvider, defaultModel, configuredProviders };
}

export function resolveAIConfig(
  channelPersona: AIPersona,
  override?: Partial<AIConfig>
): AIConfig {
  const status = getServerAIStatus();
  const provider: AIProvider = override?.provider ?? status.defaultProvider;
  const persona: AIPersona = override?.persona ?? channelPersona;
  const model =
    override?.model?.trim() || PROVIDER_DEFAULT_MODELS[provider][0];

  let apiKey = override?.apiKey?.trim();
  if (!apiKey) {
    if (provider === 'gemini') apiKey = process.env.GEMINI_API_KEY;
    if (provider === 'openai') apiKey = process.env.OPENAI_API_KEY;
    if (provider === 'groq') apiKey = process.env.GROQ_API_KEY;
  }

  const baseUrl =
    override?.baseUrl?.trim() ||
    (provider === 'ollama'
      ? process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
      : undefined);

  return {
    provider,
    model,
    persona,
    apiKey,
    baseUrl,
    temperature: override?.temperature ?? 0.6,
  };
}

function buildConversationMessages(
  history: Message[],
  prompt: string,
  persona: AIPersona
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const personaDef = AI_PERSONAS[persona];
  const systemPrompt = `${personaDef.systemPrompt}

Context rules:
- You are replying inside a realtime chat channel with software engineers and designers.
- Be accurate, practical, and well-structured with Markdown and fenced code blocks when useful.
- Do not fabricate workspace files or test output you haven't seen.`;

  const recent = history.slice(-14).map((msg) => {
    const attachmentBlock = msg.attachment
      ? `\n\n[Attached file: ${msg.attachment.filename} (${msg.attachment.language})]\n\`\`\`${msg.attachment.language}\n${msg.attachment.code}\n\`\`\``
      : '';
    if (msg.isAI) {
      return {
        role: 'assistant' as const,
        content: msg.content,
      };
    }
    return {
      role: 'user' as const,
      content: `${msg.authorName} (${msg.authorRole}): ${msg.content}${attachmentBlock}`,
    };
  });

  // Avoid duplicating the latest message if it's already the last item in history
  const last = recent[recent.length - 1];
  const msgs: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
    ...recent,
  ];
  if (!last || !last.content.includes(prompt)) {
    msgs.push({ role: 'user', content: prompt });
  }
  return msgs;
}

async function readSSELines(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  onDataLine: (data: string) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    if (signal.aborted) {
      await reader.cancel();
      break;
    }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex: number;
    while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (!line) continue;
      if (line.startsWith('data:')) {
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        onDataLine(data);
      } else if (line.startsWith('{')) {
        onDataLine(line);
      }
    }
  }
}

async function streamOpenAICompatible(
  endpoint: string,
  apiKey: string,
  params: StreamAIParams
): Promise<void> {
  const messages = buildConversationMessages(
    params.history,
    params.prompt,
    params.config.persona
  );

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: params.config.model,
      messages,
      temperature: params.config.temperature ?? 0.6,
      stream: true,
    }),
    signal: params.signal,
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => response.statusText);
    throw new Error(`Provider HTTP ${response.status}: ${text.slice(0, 260)}`);
  }

  await readSSELines(response.body, params.signal, (data) => {
    try {
      const parsed = JSON.parse(data) as {
        choices?: Array<{ delta?: { content?: string } }>;
      };
      const delta = parsed.choices?.[0]?.delta?.content;
      if (delta) params.onChunk(delta);
    } catch {
      // Ignore partial/malformed SSE frames
    }
  });
}

async function streamGemini(params: StreamAIParams): Promise<void> {
  const apiKey = params.config.apiKey;
  if (!apiKey) {
    throw new Error(
      'Gemini API key is missing. Add GEMINI_API_KEY or set it in AI Settings.'
    );
  }

  const messages = buildConversationMessages(
    params.history,
    params.prompt,
    params.config.persona
  );
  const systemInstruction = messages.find((m) => m.role === 'system')?.content ?? '';
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.config.model
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: {
        temperature: params.config.temperature ?? 0.6,
      },
    }),
    signal: params.signal,
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => response.statusText);
    throw new Error(`Gemini HTTP ${response.status}: ${text.slice(0, 260)}`);
  }

  await readSSELines(response.body, params.signal, (data) => {
    try {
      const parsed = JSON.parse(data) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) params.onChunk(text);
    } catch {
      // Ignore non-JSON frames
    }
  });
}

async function streamOllama(params: StreamAIParams): Promise<void> {
  const baseUrl = (params.config.baseUrl || 'http://localhost:11434').replace(/\/$/, '');
  const messages = buildConversationMessages(
    params.history,
    params.prompt,
    params.config.persona
  );

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: params.config.model,
      messages,
      stream: true,
      options: { temperature: params.config.temperature ?? 0.6 },
    }),
    signal: params.signal,
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => response.statusText);
    throw new Error(`Ollama HTTP ${response.status}: ${text.slice(0, 260)}`);
  }

  await readSSELines(response.body, params.signal, (data) => {
    try {
      const parsed = JSON.parse(data) as { message?: { content?: string } };
      if (parsed.message?.content) {
        params.onChunk(parsed.message.content);
      }
    } catch {
      // Ignore partial lines
    }
  });
}

function buildSmartDemoResponse(
  prompt: string,
  history: Message[],
  persona: AIPersona
): string {
  const cleaned = prompt.replace(/@ai/gi, '').trim();
  const lower = cleaned.toLowerCase();
  const latestWithAttachment = [...history]
    .reverse()
    .find((m) => Boolean(m.attachment));

  if (lower.startsWith('/summarize') || lower.includes('summarize')) {
    const recentUsers = history.filter((m) => !m.isAI).slice(-6);
    const participants = Array.from(new Set(recentUsers.map((m) => m.authorName)));
    const topics = recentUsers
      .map((m) => `- **${m.authorName}**: ${m.content.slice(0, 110)}${m.content.length > 110 ? '…' : ''}`)
      .join('\n');

    return `### Channel Summary
- **Active Contributors**: ${participants.length ? participants.join(', ') : 'Just getting started'}
- **Messages Reviewed**: ${recentUsers.length} recent thread message(s)

**Key Takeaways:**
${topics || '- No prior user messages yet—send a message or attach a snippet to collaborate.'}

> *Tip: Connect a live Gemini, OpenAI, Groq, or Ollama model in **AI Settings** for deep semantic synthesis.*`;
  }

  if (
    lower.startsWith('/review') ||
    lower.includes('review') ||
    latestWithAttachment
  ) {
    const snippet = latestWithAttachment?.attachment;
    if (snippet) {
      return `### Code Review — \`${snippet.filename}\` (${AI_PERSONAS[persona].label})

I inspected your **${snippet.language}** snippet (\`${snippet.filename}\`). Here are the highest-leverage observations:

1. **Input Validation & Bounds**: Ensure numeric parameters (capacity, timeouts, or indices) are clamped or validated at the boundary so negative values cannot corrupt internal state.
2. **Concurrency & Determinism**: Keep state transitions atomic and avoid relying on wall-clock \`Date.now()\` directly when monotonic precision (\`performance.now()\`) matters for rate/latency calculations.
3. **Improved Type-Safe Variant**:

\`\`\`${snippet.language}
// Hardened wrapper with explicit bounds & clean telemetry
export function withSafeGuard<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => TResult
) {
  return (...args: TArgs): { ok: true; value: TResult } | { ok: false; error: string } => {
    try {
      return { ok: true, value: fn(...args) };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' };
    }
  };
}
\`\`\`

Want me to write unit tests for edge cases in \`${snippet.filename}\`?`;
    }
  }

  if (
    lower.includes('websocket') ||
    lower.includes('socket') ||
    lower.includes('realtime') ||
    lower.includes('architecture') ||
    lower.includes('stack')
  ) {
    return `### Full-Stack Realtime Architecture (${AI_PERSONAS[persona].label})

For low-latency collaborative AI chat, the cleanest pattern separates **event transport** from **streaming orchestration**:

- **Shared Contract (\`@aether/shared\`)**: End-to-end typed Socket.IO events + Zod runtime validation on every inbound frame.
- **Room-Scoped Streaming**: When a client triggers \`@ai\`, the server creates a placeholder message and broadcasts \`ai:stream:start\` → \`ai:stream:chunk\` → \`ai:stream:end\` to the entire room so all participants watch tokens arrive in sync.
- **Optimistic UX**: Client renders typing indicators, presence states, and latency pings (\`ping:latency\`) with sub-50ms feedback.

\`\`\`typescript
// Example typed socket stream handler
socket.on('ai:stream:chunk', ({ messageId, chunk }) => {
  setMessages((prev) =>
    prev.map((m) =>
      m.id === messageId ? { ...m, content: m.content + chunk } : m
    )
  );
});
\`\`\``;
  }

  if (lower.includes('ui') || lower.includes('design') || lower.includes('css') || lower.includes('tailwind')) {
    return `### Modern Aesthetic Principles (${AI_PERSONAS[persona].label})

To keep a developer-focused realtime app feeling crisp and intentional:

- **Surface Hierarchy**: Use subtle luminance steps (\`#09090b\` canvas → \`#111116\` sidebar → \`#16161d\` elevated composer) separated by \`1px\` hairline borders (\`rgba(255,255,255,0.08)\`).
- **Typography Pairing**: \`Inter\` for conversational readability + \`JetBrains Mono\` for code blocks, latency badges, and timestamps.
- **Motion Discipline**: Spring entrance on new messages (\`duration: 180ms\`) and a pulsing cursor caret only while \`aiMeta.status === 'streaming'\`.`;
  }

  return `### ${AI_PERSONAS[persona].label} Response

Got your prompt: **“${cleaned.slice(0, 140)}${cleaned.length > 140 ? '…' : ''}”**

Here is how I would approach this cleanly as a full-stack engineer:

1. **Define the Contract First**: Lock down your request/response and WebSocket event shapes in a shared TypeScript package so frontend and backend stay strictly aligned.
2. **Stream Early, Fail Gracefully**: Use \`AbortController\` signals on async streams and surface clear inline status states (\`streaming\`, \`complete\`, \`stopped\`).
3. **Keep State Predictable**: Normalize messages by \`channelId\` and reconcile optimistic updates cleanly on ACK.

\`\`\`typescript
// Quick pattern: resilient async stream runner
export async function runWithAbort(
  task: (signal: AbortSignal) => Promise<void>,
  timeoutMs = 30_000
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await task(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}
\`\`\`

*Running on **Aether Local Demo Engine**—open **AI Settings** in the top bar anytime to connect **Gemini, OpenAI, Groq, or Ollama** for live external LLM streaming.*`;
}

async function streamDemo(params: StreamAIParams): Promise<void> {
  const fullText = buildSmartDemoResponse(
    params.prompt,
    params.history,
    params.config.persona
  );

  // Stream in realistic word/token slices
  const tokens = fullText.match(/(\S+\s*|\n)/g) ?? [fullText];
  for (const token of tokens) {
    if (params.signal.aborted) break;
    params.onChunk(token);
    const delay = token.includes('\n') ? 28 : 16 + Math.floor(Math.random() * 18);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

export async function streamAIResponse(params: StreamAIParams): Promise<void> {
  const { provider, apiKey } = params.config;

  if (provider === 'gemini') {
    return streamGemini(params);
  }
  if (provider === 'openai') {
    if (!apiKey) {
      throw new Error(
        'OpenAI API key is missing. Add OPENAI_API_KEY or configure it in AI Settings.'
      );
    }
    return streamOpenAICompatible(
      'https://api.openai.com/v1/chat/completions',
      apiKey,
      params
    );
  }
  if (provider === 'groq') {
    if (!apiKey) {
      throw new Error(
        'Groq API key is missing. Add GROQ_API_KEY or configure it in AI Settings.'
      );
    }
    return streamOpenAICompatible(
      'https://api.groq.com/openai/v1/chat/completions',
      apiKey,
      params
    );
  }
  if (provider === 'ollama') {
    return streamOllama(params);
  }
  return streamDemo(params);
}

export function generateSmartSuggestions(history: Message[]): string[] {
  const last = history[history.length - 1];
  if (!last) {
    return [
      '@ai explain our realtime WebSocket architecture',
      '@ai /summarize recent discussion',
      'Share a TypeScript snippet for review',
    ];
  }
  if (last.attachment) {
    return [
      `@ai /review ${last.attachment.filename} for edge cases`,
      `@ai write unit tests for ${last.attachment.filename}`,
      'Looks clean! Any performance tradeoffs?',
    ];
  }
  if (last.isAI) {
    return [
      '@ai show a production TypeScript example',
      '@ai what are the failure modes here?',
      '@ai /summarize key action items',
    ];
  }
  return [
    '@ai weigh in with pros and tradeoffs',
    '@ai /summarize this thread',
    'Can you attach the snippet so we can review it?',
  ];
}
