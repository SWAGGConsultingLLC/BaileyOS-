/**
 * Living Archive is the historical record, retention, and cycle room.
 * Live archive rows are not wired here. Closed cycles stay PENDING.
 * This module never invents records, votes, or timestamps.
 */

import { RETENTION_DAYS } from '../age-gate/retention';

export const ARCHIVE_RETENTION_DAYS = RETENTION_DAYS;

export const ARCHIVE_DOCTRINE = 'AI prepares, Steward ABSCS81 decides.';

export const ARCHIVE_READ_ONLY_LINKS = [
  {
    href: '/canon',
    title: '81 Canon',
    detail: 'Public and free to read. No sign-in. This archive room does not rewrite the Canon.',
  },
  {
    href: '/mission-control',
    title: 'Mission Control',
    detail: 'Operational command room for the active corridor. This archive stays read-only.',
  },
  {
    href: 'https://os.swaggconsulting.com/mission-control/living-archive.html',
    title: 'Standalone archive notes',
    detail: 'Public Living Archive visualizer. This gated room does not copy its counts or invent a substitute feed.',
  },
] as const;

export type ArchivePanel = {
  id: string;
  title: string;
  status: 'PENDING' | 'STATIC FRAMING';
  detail: string;
};

export const ARCHIVE_PANELS: ArchivePanel[] = [
  {
    id: 'retention-cycle',
    title: '28-day lunar retention cycle',
    status: 'STATIC FRAMING',
    detail: `Records in this suite expire after ${ARCHIVE_RETENTION_DAYS} days. This room states that cycle. It does not start, close, or purge a cycle.`,
  },
  {
    id: 'closed-cycles',
    title: 'Closed cycles',
    status: 'PENDING',
    detail: 'No closed cycle is wired to this room yet. Nothing is listed, dated, or counted here.',
  },
  {
    id: 'archived-records',
    title: 'Archived record overview',
    status: 'PENDING',
    detail: 'Live archive data is not wired to this gated room. No record, vote, or timestamp is shown.',
  },
  {
    id: 'standalone-notes',
    title: 'Standalone archive notes',
    status: 'STATIC FRAMING',
    detail: 'The public Living Archive visualizer remains a separate static page. This gated room does not copy its live counts or invent a substitute feed.',
  },
];
