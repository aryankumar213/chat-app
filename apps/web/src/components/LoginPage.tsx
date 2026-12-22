import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';

export interface AuthSession {
  id: string;
  name: string;
  role: string;
  avatarColor: string;
  avatarUrl?: string;
  email?: string;
  authProvider: 'google' | 'guest';
  token?: string;
}

interface LoginPageProps {
  onAuthenticated: (session: AuthSession) => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with';
              shape?: 'rectangular' | 'pill';
            }
          ) => void;
        };
      };
    };
  }
}

export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const [clientId, setClientId] = useState<string>(
    () =>
      import.meta.env.VITE_GOOGLE_CLIENT_ID ||
      localStorage.getItem('aether:googleClientId') ||
      ''
  );
  const [showClientIdInput, setShowClientIdInput] = useState(false);
  const [customClientId, setCustomClientId] = useState(clientId);
  const [gsiReady, setGsiReady] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState('');
  const [guestRole, setGuestRole] = useState('Full-Stack Dev');

  // Fetch server-configured Google Client ID if not set in Vite env
  useEffect(() => {
    if (clientId) return;
    const baseUrl = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');
    fetch(`${baseUrl}/api/auth/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { googleClientId?: string | null } | null) => {
        if (data?.googleClientId) {
          setClientId(data.googleClientId);
          setCustomClientId(data.googleClientId);
        }
      })
      .catch(() => {
        // Server might be starting; guest mode remains available
      });
  }, [clientId]);

  // Load Google Identity Services script & render official button
  useEffect(() => {
    if (!clientId) {
      setGsiReady(false);
      return;
    }

    const initGSI = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response.credential) {
            setError('Google sign-in did not return a credential.');
            return;
          }
          setLoadingGoogle(true);
          setError(null);
          try {
            const baseUrl = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');
            const res = await fetch(`${baseUrl}/api/auth/google`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ credential: response.credential }),
            });
            const rawText = await res.text();
            let data: {
              ok?: boolean;
              token?: string;
              user?: AuthSession;
              error?: string;
            } | null = null;
            try {
              data = rawText ? JSON.parse(rawText) : null;
            } catch {
              data = null;
            }

            if (res.ok && data?.ok && data.user) {
              onAuthenticated({
                ...data.user,
                token: data.token,
                authProvider: 'google',
              });
              return;
            }

            // Fallback when frontend is deployed without VITE_SERVER_URL yet:
            // verify the Google ID token directly via Google's tokeninfo endpoint
            if (!data || res.status === 404 || res.status === 405) {
              const gRes = await fetch(
                `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(
                  response.credential
                )}`
              );
              if (!gRes.ok) {
                throw new Error('Google rejected the sign-in token.');
              }
              const gPayload = (await gRes.json()) as {
                sub: string;
                email?: string;
                name?: string;
                picture?: string;
              };
              onAuthenticated({
                id: `google-${gPayload.sub}`,
                name:
                  gPayload.name ||
                  gPayload.email?.split('@')[0] ||
                  'Google User',
                role: 'Google Member',
                avatarColor: '#6366f1',
                avatarUrl: gPayload.picture,
                email: gPayload.email,
                authProvider: 'google',
              });
              return;
            }

            throw new Error(data.error || 'Google authentication failed');
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : 'Failed to verify Google account'
            );
          } finally {
            setLoadingGoogle(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 320,
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGSI();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', initGSI);
      return () => existingScript.removeEventListener('load', initGSI);
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGSI;
    script.onerror = () =>
      setError('Could not load Google Sign-In script (check network).');
    document.head.appendChild(script);
  }, [clientId, onAuthenticated]);

  const handleSaveClientId = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customClientId.trim();
    if (!trimmed) return;
    localStorage.setItem('aether:googleClientId', trimmed);
    setClientId(trimmed);
    setShowClientIdInput(false);
    setError(null);
  };

  const handleGuestSubmit = (e: FormEvent) => {
    e.preventDefault();
    const name = guestName.trim() || 'Developer';
    onAuthenticated({
      id: `user-${Math.random().toString(36).slice(2, 8)}`,
      name,
      role: guestRole.trim() || 'Full-Stack Dev',
      avatarColor: '#6366f1',
      authProvider: 'guest',
    });
  };

  return (
    <div className="relative flex min-h-screen w-screen items-center justify-center overflow-y-auto bg-[#08090d] p-4 text-zinc-100">
      {/* Ambient Background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 h-[28rem] w-[28rem] rounded-full bg-indigo-600/20 blur-[140px]" />
        <div className="absolute right-1/4 -bottom-32 h-[24rem] w-[24rem] rounded-full bg-cyan-500/15 blur-[140px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-[#0e1017]/90 shadow-2xl backdrop-blur-2xl md:grid-cols-12"
      >
        {/* Left Hero Panel */}
        <div className="flex flex-col justify-between border-b border-white/10 bg-gradient-to-br from-indigo-500/12 via-transparent to-cyan-500/10 p-8 md:col-span-6 md:border-r md:border-b-0">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-lg shadow-indigo-500/30"
                style={{
                  background:
                    'linear-gradient(135deg, #6366f1 0%, #06b6d4 100%)',
                }}
              >
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-semibold tracking-tight text-white">
                    Aether
                  </span>
                  <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-300">
                    v1.0
                  </span>
                </div>
                <p className="text-xs text-zinc-400">
                  Realtime Collaborative Chat + Streaming AI
                </p>
              </div>
            </div>

            <h1 className="text-2xl leading-snug font-semibold tracking-tight text-white">
              Ship faster with AI-native team channels.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
              Built for full-stack engineers: typed Socket.IO rooms, live
              streaming AI copilots, syntax-highlighted code snippets, and
              realtime WebSocket telemetry.
            </p>
          </div>

          <div className="mt-8 space-y-3 text-xs text-zinc-300">
            <div className="flex items-center gap-2.5">
              <Zap className="h-4 w-4 text-amber-400" />
              <span>Token-by-token WebSocket AI streaming (`@ai`)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Bot className="h-4 w-4 text-cyan-400" />
              <span>Gemini, OpenAI, Groq, Ollama & local Demo Engine</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Code2 className="h-4 w-4 text-indigo-400" />
              <span>Shared TypeScript + Zod contracts & live WS inspector</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Google OAuth 2.0 verified identity & session JWT</span>
            </div>
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="flex flex-col justify-center p-8 md:col-span-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-white">
              Sign in to workspace
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Use your Google account for verified identity across channels.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Google Sign-In Section */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            {clientId ? (
              <div className="flex flex-col items-center gap-2.5">
                <div ref={googleBtnRef} className="min-h-[42px]" />
                {!gsiReady && (
                  <p className="text-[11px] text-zinc-400">
                    Loading Google Sign-In…
                  </p>
                )}
                {loadingGoogle && (
                  <p className="text-xs text-indigo-300">
                    Verifying Google account…
                  </p>
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Google OAuth Client ID active</span>
                  <button
                    type="button"
                    onClick={() => setShowClientIdInput((v) => !v)}
                    className="ml-1 text-zinc-400 underline hover:text-zinc-200"
                  >
                    change
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowClientIdInput((v) => !v)}
                  className="flex w-full items-center justify-center gap-2.5 rounded-full border border-white/15 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 shadow-sm transition hover:bg-zinc-100"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Sign in with Google</span>
                </button>
                <p className="text-center text-[11px] leading-relaxed text-zinc-400">
                  Set <code className="font-mono text-indigo-300">VITE_GOOGLE_CLIENT_ID</code>{' '}
                  in <code className="font-mono">.env</code> or click above to paste your Google OAuth Client ID.
                </p>
              </div>
            )}

            {showClientIdInput && (
              <form onSubmit={handleSaveClientId} className="mt-3 space-y-2 border-t border-white/10 pt-3">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                  <KeyRound className="h-3 w-3 text-amber-400" />
                  Google OAuth Client ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customClientId}
                    onChange={(e) => setCustomClientId(e.target.value)}
                    placeholder="123456-xxxx.apps.googleusercontent.com"
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-[11px] text-white outline-none focus:border-indigo-400"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
                  >
                    Apply
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="font-mono text-[10.5px] text-zinc-500 uppercase">
              or quick local access
            </span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {/* Guest / Dev Mode Form */}
          <form onSubmit={handleGuestSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Display Name
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Alex Rivera"
                  maxLength={32}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Role Badge
                </label>
                <input
                  type="text"
                  value={guestRole}
                  onChange={(e) => setGuestRole(e.target.value)}
                  maxLength={32}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
            >
              <span>Continue as Developer Guest</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
