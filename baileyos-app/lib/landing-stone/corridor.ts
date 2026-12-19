export const CORRIDOR_NAMES = [
  '81 Canon',
  'Signal Ark',
  'Landing Stone',
  'Type Check',
  'Replay Validation',
  'Witness Log',
  'Independent Verification',
  'Steward Review',
] as const;

const STEP_IDS = [
  'canon',
  'signal-ark',
  'landing-stone',
  'type-check',
  'replay-validation',
  'witness-log',
  'independent-verification',
  'steward-review',
] as const;

export type CorridorLog = {
  configured: boolean;
  records: unknown[];
  error?: string;
};

export type CorridorStep = {
  id: (typeof STEP_IDS)[number];
  name: (typeof CORRIDOR_NAMES)[number];
  mark: string;
  href?: string;
  reason?: string;
};

const READ_FAILED = 'The ruling log could not be read.';

function landingMark(log: CorridorLog): { mark: string; reason: string } {
  if (!log.configured || log.error) {
    return { mark: 'SAMPLE · PENDING', reason: log.error || READ_FAILED };
  }
  if (log.records.length === 0) {
    return { mark: 'LIVE · PENDING', reason: 'no ruling records yet' };
  }
  const count = log.records.length;
  return {
    mark: 'LIVE · PENDING',
    reason: count === 1 ? '1 ruling record stored' : `${count} ruling records stored`,
  };
}

/** Reports the stored ruling log. A session does not set a step, a consensus, or a write. */
export function corridorReport(log: CorridorLog): { steps: CorridorStep[] } {
  const landing = landingMark(log);
  const steps: CorridorStep[] = [
    { id: 'canon', name: '81 Canon', mark: 'linked', href: '/canon' },
    { id: 'signal-ark', name: 'Signal Ark', mark: 'linked', href: '/signal-ark' },
    { id: 'landing-stone', name: 'Landing Stone', mark: landing.mark, href: '/landing-stone', reason: landing.reason },
    { id: 'type-check', name: 'Type Check', mark: 'PENDING', href: '/landing-stone/type-check' },
    { id: 'replay-validation', name: 'Replay Validation', mark: 'PENDING' },
    { id: 'witness-log', name: 'Witness Log', mark: 'PENDING' },
    { id: 'independent-verification', name: 'Independent Verification', mark: 'PENDING' },
    { id: 'steward-review', name: 'Steward Review', mark: 'PENDING', reason: 'Only Brian decides.' },
  ];
  return { steps };
}
