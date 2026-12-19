/**
 * Online / Degraded / Dark continuity for field and drone operations.
 * Live detection uses this browser only. Preview is a labeled inspect toggle.
 * Flight telemetry, RC link, and live video are not configured.
 */

export const OPERATING_MODES = ['online', 'degraded', 'dark'] as const;
export type OperatingMode = (typeof OPERATING_MODES)[number];
export type ModePreview = OperatingMode | 'live';

export type ConnectionHint = {
  online: boolean;
  effectiveType?: string | null;
  downlink?: number | null;
  rtt?: number | null;
  saveData?: boolean | null;
};

export type ContinuityRules = {
  mode: OperatingMode;
  statusLabel: 'ONLINE' | 'DEGRADED' | 'DARK';
  liveDetection: 'live';
  flightTelemetry: 'not configured';
  rcLink: 'not configured';
  liveVideo: 'not configured';
  cloudSync: 'not configured';
  syncQueue: 'not configured';
  humanAuthorizationRequired: true;
  darkRequiresExplicitConfirm: boolean;
  localCacheRetentionDays: 28;
  summary: string;
};

export function isOperatingMode(value: unknown): value is OperatingMode {
  return value === 'online' || value === 'degraded' || value === 'dark';
}

/** Dark when the browser reports offline. Degraded on a slow or constrained link. */
export function detectOperatingMode(hint: ConnectionHint): OperatingMode {
  if (!hint.online) return 'dark';
  const type = (hint.effectiveType || '').toLowerCase();
  if (type === 'slow-2g' || type === '2g') return 'degraded';
  if (typeof hint.rtt === 'number' && hint.rtt >= 750) return 'degraded';
  if (typeof hint.downlink === 'number' && hint.downlink > 0 && hint.downlink < 0.5) return 'degraded';
  if (hint.saveData === true) return 'degraded';
  return 'online';
}

export function resolveDisplayedMode(live: OperatingMode, preview: ModePreview): OperatingMode {
  return preview === 'live' ? live : preview;
}

export function continuityRules(mode: OperatingMode): ContinuityRules {
  const statusLabel = mode === 'online' ? 'ONLINE' : mode === 'degraded' ? 'DEGRADED' : 'DARK';
  const summary = mode === 'online'
    ? 'This device reports a usable link. Field continuity can read this browser. Flight telemetry, RC link, live video, and cloud sync are not configured.'
    : mode === 'degraded'
      ? 'This device reports a constrained link. Continuity stays on this device. Nothing is queued for cloud sync because sync is not configured.'
      : 'This device reports no network. Continuity stays on this device. Flight telemetry and cloud sync are not configured. Every field action still needs a human authorization.';
  return {
    mode,
    statusLabel,
    liveDetection: 'live',
    flightTelemetry: 'not configured',
    rcLink: 'not configured',
    liveVideo: 'not configured',
    cloudSync: 'not configured',
    syncQueue: 'not configured',
    humanAuthorizationRequired: true,
    darkRequiresExplicitConfirm: mode === 'dark',
    localCacheRetentionDays: 28,
    summary,
  };
}

export function readConnectionHint(nav: {
  onLine?: boolean;
  connection?: {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
    saveData?: boolean;
  } | null;
} | null): ConnectionHint {
  const connection = nav?.connection ?? null;
  return {
    online: nav?.onLine !== false,
    effectiveType: connection?.effectiveType ?? null,
    downlink: typeof connection?.downlink === 'number' ? connection.downlink : null,
    rtt: typeof connection?.rtt === 'number' ? connection.rtt : null,
    saveData: connection?.saveData === true,
  };
}
