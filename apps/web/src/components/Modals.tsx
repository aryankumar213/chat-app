import { useState, type FormEvent } from 'react';
import { Bot, Hash, KeyRound, Sparkles, User, X } from 'lucide-react';
import {
  AI_PERSONAS,
  PROVIDER_DEFAULT_MODELS,
  type AIConfig,
  type AIPersona,
  type AIProvider,
  type CreateChannelPayload,
  type UserProfile,
} from '@aether/shared';

interface AISettingsModalProps {
  config: AIConfig;
  configuredProviders: AIProvider[];
  onSave: (next: AIConfig) => void;
  onClose: () => void;
}

export function AISettingsModal({
  config,
  configuredProviders,
  onSave,
  onClose,
}: AISettingsModalProps) {
  const [provider, setProvider] = useState<AIProvider>(config.provider);
  const [model, setModel] = useState(config.model);
  const [apiKey, setApiKey] = useState(config.apiKey ?? '');
  const [baseUrl, setBaseUrl] = useState(
    config.baseUrl ?? 'http://localhost:11434'
  );
  const [temperature, setTemperature] = useState(config.temperature ?? 0.6);

  const handleProviderChange = (nextProvider: AIProvider) => {
    setProvider(nextProvider);
    setModel(PROVIDER_DEFAULT_MODELS[nextProvider][0]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      ...config,
      provider,
      model: model.trim() || PROVIDER_DEFAULT_MODELS[provider][0],
      apiKey: apiKey.trim() || undefined,
      baseUrl: provider === 'ollama' ? baseUrl.trim() : undefined,
      temperature,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                AI Streaming Engine Settings
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Switch seamlessly between built-in Demo or live LLM providers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Provider
            </label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {(Object.keys(PROVIDER_DEFAULT_MODELS) as AIProvider[]).map((p) => {
                const active = provider === p;
                const serverConfigured = configuredProviders.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleProviderChange(p)}
                    className={`rounded-xl border px-2.5 py-2 text-center text-xs font-medium capitalize transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div>{p}</div>
                    {serverConfigured && p !== 'demo' && p !== 'ollama' && (
                      <div className="mt-0.5 font-mono text-[9px] text-emerald-400">
                        .env ready
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Model
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {PROVIDER_DEFAULT_MODELS[provider].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setModel(preset)}
                  className={`rounded-lg border px-2 py-1 font-mono text-[11px] transition ${
                    model === preset
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>

          {(provider === 'gemini' || provider === 'openai' || provider === 'groq') && (
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                API Key (optional if set in server <code className="font-mono">.env</code>)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={`Enter ${provider.toUpperCase()} API key...`}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
            </div>
          )}

          {provider === 'ollama' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Ollama Base URL
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-indigo-500"
              />
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Temperature</span>
              <span className="font-mono text-indigo-300">{temperature}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1.5"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Save Engine Config
          </button>
        </div>
      </form>
    </div>
  );
}

interface ProfileModalProps {
  user: UserProfile;
  onSave: (profile: { name: string; role: string; avatarColor: string }) => void;
  onClose: () => void;
}

const SWATCHES = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

export function ProfileModal({ user, onSave, onClose }: ProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState(user.role);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      role: role.trim() || 'Full-Stack Dev',
      avatarColor,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Your Live Identity
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={32}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Engineering Role / Badge
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              maxLength={32}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[var(--text-secondary)]">
              Avatar Accent
            </label>
            <div className="flex gap-2">
              {SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setAvatarColor(swatch)}
                  className={`h-7 w-7 rounded-full transition ${
                    avatarColor === swatch ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Update Profile
          </button>
        </div>
      </form>
    </div>
  );
}

interface CreateChannelModalProps {
  onCreate: (payload: CreateChannelPayload) => void;
  onClose: () => void;
}

export function CreateChannelModal({
  onCreate,
  onClose,
}: CreateChannelModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'public' | 'ai-direct'>('public');
  const [aiPersona, setAiPersona] = useState<AIPersona>('copilot');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    onCreate({
      name: name.trim(),
      description: description.trim() || 'Collaborative realtime channel',
      type,
      aiPersona,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Create Channel or AI Thread
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType('public')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium ${
                type === 'public'
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Hash className="h-3.5 w-3.5" />
              Team Channel
            </button>
            <button
              type="button"
              onClick={() => setType('ai-direct')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium ${
                type === 'ai-direct'
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              1:1 AI Thread
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={36}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'ai-direct' ? 'Architecture Copilot' : 'backend-api'}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Topic / Description
            </label>
            <input
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this space for?"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Default AI Persona
            </label>
            <select
              value={aiPersona}
              onChange={(e) => setAiPersona(e.target.value as AIPersona)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-indigo-500"
            >
              {(Object.keys(AI_PERSONAS) as AIPersona[]).map((k) => (
                <option key={k} value={k}>
                  {AI_PERSONAS[k].label} — {AI_PERSONAS[k].tagline}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Create
          </button>
        </div>
      </form>
    </div>
  );
}
