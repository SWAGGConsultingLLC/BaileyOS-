import { fetchSuiteUser } from './hosted';
import { linkedInMarkerMatches } from './marker';
import { decideSuiteSubject, type SuiteConfig, type SuiteDecision } from './verify';

/** Auth-server user plus this session's LinkedIn evidence. The client cannot supply the provider. */
export async function acceptSuiteSession(token: string, config: SuiteConfig, marker?: string | null): Promise<SuiteDecision> {
  const user = await fetchSuiteUser(token, config);
  const linkedInMarker = await linkedInMarkerMatches(token, marker);
  return decideSuiteSubject(token, user, { linkedInMarker });
}
