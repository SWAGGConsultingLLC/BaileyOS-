/**
 * On-device age threshold check.
 * Birth year stays in the caller's memory. This module never writes storage and never sends a request.
 * Year-only input cannot confirm a birthday, so the threshold year itself is a boundary.
 */

export const DEFAULT_THRESHOLD = 18;
export const MIN_BIRTH_YEAR = 1900;

export type ThresholdOutcome = 'above' | 'below' | 'boundary' | 'invalid';

export type ThresholdCheck = {
  outcome: ThresholdOutcome;
  recommendation: string;
  humanAuthorizationRequired: true;
};

export function parseBirthYear(raw: string, currentYear: number): number | null {
  const text = raw.trim();
  if (!/^\d{4}$/.test(text)) return null;
  const year = Number(text);
  if (!Number.isInteger(year) || year < MIN_BIRTH_YEAR || year > currentYear) return null;
  return year;
}

export function checkAgeThreshold(
  birthYear: number | null,
  threshold: number,
  currentYear: number,
): ThresholdCheck {
  const humanAuthorizationRequired = true as const;
  if (
    birthYear == null
    || !Number.isInteger(birthYear)
    || !Number.isInteger(threshold)
    || threshold < 1
    || !Number.isInteger(currentYear)
  ) {
    return {
      outcome: 'invalid',
      recommendation: 'Enter a four-digit birth year. It stays in this browser tab.',
      humanAuthorizationRequired,
    };
  }
  const years = currentYear - birthYear;
  if (years > threshold) {
    return {
      outcome: 'above',
      recommendation: 'Prepared: the self-attested year is above the threshold. Credential trust stays Untrusted. A steward still decides.',
      humanAuthorizationRequired,
    };
  }
  if (years < threshold) {
    return {
      outcome: 'below',
      recommendation: 'Prepared: the self-attested year is below the threshold. Credential trust stays Untrusted. The gate stays held.',
      humanAuthorizationRequired,
    };
  }
  return {
    outcome: 'boundary',
    recommendation: 'Prepared: the birth year sits on the threshold boundary. Month and day are not collected, so a human must decide.',
    humanAuthorizationRequired,
  };
}

export function canAuthorizeOpen(outcome: ThresholdOutcome): boolean {
  return outcome === 'above' || outcome === 'boundary';
}
