import type { NestSignal, PrivacyClass } from './types';

export function isPrivacyClass(value: unknown): value is PrivacyClass {
  return value === 'public_aggregate' || value === 'steward_only';
}

/** Fail closed: only the exact public_aggregate label stays public. */
export function failClosedPrivacy(value: unknown): PrivacyClass {
  return value === 'public_aggregate' ? 'public_aggregate' : 'steward_only';
}

export function withFailClosedPrivacy<T extends { privacy_class?: unknown }>(row: T): T & { privacy_class: PrivacyClass } {
  return { ...row, privacy_class: failClosedPrivacy(row.privacy_class) };
}

/** Public callers never receive steward_only rows. Unknown labels fail closed. */
export function filterByPrivacy(rows: NestSignal[], steward: boolean): NestSignal[] {
  const closed = rows.map((row) => withFailClosedPrivacy(row));
  if (steward) return closed.filter((row) => isPrivacyClass(row.privacy_class));
  return closed.filter((row) => row.privacy_class === 'public_aggregate');
}

export function publicNeverSeesStewardOnly(rows: NestSignal[]): boolean {
  return rows.every((row) => failClosedPrivacy(row.privacy_class) === 'public_aggregate');
}

/** Agreement for a public caller may count only public_aggregate source labels. */
export function publicAgreementSignals(rows: NestSignal[], steward: boolean): NestSignal[] {
  return filterByPrivacy(rows, steward);
}
