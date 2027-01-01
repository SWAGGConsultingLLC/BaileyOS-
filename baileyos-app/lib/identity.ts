const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

export type ProfileVisibility = {
  displayName: string;
  showName: boolean;
  showPhoto: boolean;
};

function cleanName(value: unknown): string | null {
  const rawName = typeof value === 'string' ? value.trim() : '';
  return rawName
    && rawName.length <= 80
    && !rawName.includes('@')
    && !UUID.test(rawName)
    ? rawName
    : null;
}

function httpsPicture(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Name and picture from a Google, X, LinkedIn, or Facebook identity. Ids, subjects, and email addresses are dropped. */
export function oauthPresentation(data: unknown): { name: string | null; picture: string | null } {
  if (!data || typeof data !== 'object') return { name: null, picture: null };
  const record = data as Record<string, unknown>;
  const name = cleanName(record.name) || cleanName(record.full_name) || cleanName(record.user_name);
  const picture = httpsPicture(record.picture) || httpsPicture(record.avatar_url) || httpsPicture(record.picture_url);
  return { name, picture };
}

/** Name and picture from a LinkedIn identity. Ids, subjects, and email addresses are dropped. */
export function linkedInPresentation(data: unknown): { name: string | null; picture: string | null } {
  return oauthPresentation(data);
}

/** What this person sees above the map. A missing profile uses the LinkedIn name and photo. */
export function visibleIdentity(
  linkedIn: { name: string | null; picture: string | null },
  profile: ProfileVisibility | null,
): { name: string | null; picture: string | null } {
  if (!profile) return linkedIn;
  return {
    name: profile.showName ? profile.displayName : null,
    picture: profile.showPhoto ? linkedIn.picture : null,
  };
}
