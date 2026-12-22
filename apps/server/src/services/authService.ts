import crypto from 'node:crypto';

const AUTH_SECRET =
  process.env.AUTH_SECRET || 'aether-dev-secret-change-in-production';

export interface GoogleTokenPayload {
  sub: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  aud?: string;
}

export interface VerifiedGoogleUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  authProvider: 'google';
}

export async function verifyGoogleIdToken(
  credential: string
): Promise<VerifiedGoogleUser> {
  if (!credential || credential.length < 20) {
    throw new Error('Missing or invalid Google credential');
  }

  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(
      credential
    )}`
  );
  if (!res.ok) {
    throw new Error('Google rejected the ID token');
  }

  const payload = (await res.json()) as GoogleTokenPayload;
  const expectedClientId =
    process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;

  if (expectedClientId && payload.aud !== expectedClientId) {
    throw new Error('Google token audience mismatch');
  }

  if (!payload.sub || !payload.email) {
    throw new Error('Google token did not contain required user claims');
  }

  return {
    id: `google-${payload.sub}`,
    name: payload.name || payload.email.split('@')[0],
    email: payload.email,
    avatarUrl: payload.picture,
    authProvider: 'google',
  };
}

export function signSessionToken(user: VerifiedGoogleUser): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString(
    'base64url'
  );
  const body = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}
