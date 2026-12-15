import type { StewardGrant } from '../steward/decide';
import { stewardReportAccess, type ReportAccess } from '../steward/report';

/**
 * Steward depth access.
 * The subject is the verified suite id from the Auth server.
 * A display name is not an input and cannot grant this.
 */
export function stewardDepthAccess(subject: string | null, grant: StewardGrant | null): ReportAccess {
  return stewardReportAccess(subject, grant);
}
