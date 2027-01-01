import type { NestSignal, PrivacyClass } from './types';

export function isPrivacyClass(value: unknown): value is PrivacyClass {
  return value === 'public_aggregate' || value === 'steward_only';
}

/** Public callers never receive steward_only rows. */
export function filterByPrivacy(rows: NestSignal[], steward: boolean): NestSignal[] {
  if (steward) return rows.filter((row) => isPrivacyClass(row.privacy_class));
  return rows.filter((row) => row.privacy_class === 'public_aggregate');
}

export function publicNeverSeesStewardOnly(rows: NestSignal[]): boolean {
  return rows.every((row) => row.privacy_class !== 'steward_only');
}
