import { admin } from '../supabaseAdmin';
import { isSuiteMemberProvider, isSuiteOauthProvider, type SuiteOauthProvider } from '../suite/providers';
import type { StewardGrant } from './decide';

function missingProviderColumn(error: { message?: string; code?: string } | null): boolean {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`;
  return /verified_suite_subjects_provider_check|provider_check|check constraint/i.test(text);
}

/** Records the map auth user id together with the Google, X, LinkedIn, or Facebook subject. A different pair is refused. */
export async function rememberSuiteSubject(
  subject: string,
  providerSub: string,
  provider: SuiteOauthProvider | string = 'linkedin_oidc',
): Promise<void> {
  const storedProvider = isSuiteOauthProvider(provider) ? provider : 'linkedin_oidc';
  const client = admin();
  const existing = await client
    .from('verified_suite_subjects')
    .select('subject_id, provider, provider_sub')
    .eq('subject_id', subject)
    .maybeSingle();
  if (existing.error) throw new Error('remember failed');
  if (
    existing.data
    && existing.data.provider
    && existing.data.provider_sub
    && existing.data.provider === storedProvider
    && existing.data.provider_sub !== providerSub
  ) {
    throw new Error('remember failed');
  }
  const other = await client
    .from('verified_suite_subjects')
    .select('subject_id')
    .eq('provider', storedProvider)
    .eq('provider_sub', providerSub)
    .maybeSingle();
  if (other.error) throw new Error('remember failed');
  if (other.data && other.data.subject_id !== subject) throw new Error('remember failed');
  const row = {
    subject_id: subject,
    provider: storedProvider,
    provider_sub: providerSub,
    last_seen_at: new Date().toISOString(),
  };
  const written = await client.from('verified_suite_subjects').upsert(row, { onConflict: 'subject_id' });
  if (!written.error) return;
  if (!missingProviderColumn(written.error) || storedProvider === 'linkedin_oidc') throw new Error('remember failed');
  const fallback = await client.from('verified_suite_subjects').upsert(
    {
      subject_id: subject,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'subject_id' },
  );
  if (fallback.error) throw new Error('remember failed');
}

export async function readSuiteCounts(now = new Date()): Promise<{ members: number; recentSignIns: number }> {
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const client = admin();
  const members = await client.from('verified_suite_subjects').select('subject_id', { count: 'exact', head: true });
  if (members.error) throw new Error('count failed');
  const recent = await client
    .from('verified_suite_subjects')
    .select('subject_id', { count: 'exact', head: true })
    .gte('last_seen_at', since);
  if (recent.error) throw new Error('count failed');
  return { members: members.count ?? 0, recentSignIns: recent.count ?? 0 };
}

export async function readStewardGrant(subject: string): Promise<StewardGrant | null> {
  const { data, error } = await admin()
    .from('steward_grants')
    .select('subject_id, revoked_at')
    .eq('subject_id', subject)
    .maybeSingle();
  if (error) throw new Error('grant read failed');
  if (!data) return null;
  return { subjectId: data.subject_id, revokedAt: data.revoked_at };
}

export function verifiedProviderAllowed(provider: unknown): boolean {
  return provider == null || isSuiteMemberProvider(provider);
}
