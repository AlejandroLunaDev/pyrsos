import { Injectable } from '@nestjs/common';
import { env } from '../../core/config/env.js';
import type { GoogleIdentity } from './auth.repository.js';
import { identityUnavailable } from './auth.errors.js';

interface SupabaseUser {
  identities?: {
    provider?: unknown;
    identity_data?: Record<string, unknown>;
  }[];
}

/**
 * Supabase proves who the person is at sign-in and plays no part in the session afterwards. Only the Google identity
 * counts, read from `identities` (written by Supabase from Google's token): never `user_metadata`, which the person can
 * edit, and never the email, which would hand an account to whoever shows the same address.
 */
@Injectable()
export class SupabaseIdentity {
  private readonly url = `${env.SUPABASE_URL}/auth/v1/user`;

  /** Null when Supabase refuses the token or it carries no Google identity. */
  async verify(token: string): Promise<GoogleIdentity | null> {
    const response = await fetch(this.url, {
      headers: {
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
        authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (response && response.status >= 400 && response.status < 500)
      return null;
    if (!response?.ok) throw identityUnavailable();

    const user = (await response.json()) as SupabaseUser;
    const data = user.identities?.find(
      (identity) => identity.provider === 'google',
    )?.identity_data;
    if (!data || typeof data.sub !== 'string' || !data.sub) return null;
    return {
      googleSub: data.sub,
      email: text(data.email),
      name: text(data.full_name) ?? text(data.name),
      picture: https(data.avatar_url) ?? https(data.picture),
    };
  }
}

const text = (value: unknown) =>
  typeof value === 'string' && value ? value : null;

/** Only an https URL is ever shown as an image. */
const https = (value: unknown) => {
  const url = text(value);
  return url?.startsWith('https://') && url.length <= 1000 ? url : null;
};
