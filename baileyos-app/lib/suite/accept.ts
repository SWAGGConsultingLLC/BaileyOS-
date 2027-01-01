import { fetchSuiteUser } from './hosted';
import { suiteMarkerMatches } from './marker';
import { decideSuiteSubject, type SuiteConfig, type SuiteDecision } from './verify';

/** Auth-server user plus this session's OAuth evidence. The client cannot supply the provider. */
export async function acceptSuiteSession(token: string, config: SuiteConfig, marker?: string | null): Promise<SuiteDecision> {
  const user = await fetchSuiteUser(token, config);
  const suiteMarker = await suiteMarkerMatches(token, marker);
  return decideSuiteSubject(token, user, { suiteMarker, linkedInMarker: suiteMarker });
}
