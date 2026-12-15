import { homeBook, INQUIRY_GROUP, INQUIRY_NAMES, type CanonHit, type CanonScan, type InquiryName } from './scan';

export const DEPTHS = ['surface', 'opened', 'canon', 'tied'] as const;
export type DepthId = (typeof DEPTHS)[number];

export type LayerSetting = { id: DepthId; enabled: boolean; reveals: string };

export const DEFAULT_LAYERS: LayerSetting[] = [
  { id: 'surface', enabled: true, reveals: 'The four Inhabitation inquiries by name, and whether their own canon book has a text.' },
  { id: 'opened', enabled: true, reveals: 'How many canon lines name each inquiry, and which books those lines are in.' },
  { id: 'canon', enabled: true, reveals: 'Up to two canon lines for each inquiry, with the real total beside them.' },
  { id: 'tied', enabled: true, reveals: 'Books where more than one inquiry is named, and any line that names two.' },
];

export const DEPTH_PLACE: Record<DepthId, string> = {
  surface: 'Four Signals, after the ark is open',
  opened: 'Dashboard, or a click inside Four Signals',
  canon: '81 Canon tab',
  tied: 'AI Agents tab',
};

export const ARCHIVE_NOT_CONNECTED = 'The living archive is not connected to this suite. No archive rows are shown.';
export const ARCHIVE_NOT_TIED = 'The archive table is on this suite and is not tied to these inquiries. No archive rows are shown.';
export const EXCERPT_LIMIT = 2;

export type InquiryView = {
  name: InquiryName;
  group: typeof INQUIRY_GROUP;
  home?: { book: number; name: string; hasText: boolean } | null;
  lines?: number;
  books?: { book: number; name: string; lines: number }[];
  excerpts?: { ref: string; text: string }[];
  excerptTotal?: number;
};

export type TieView = {
  sameLine: number;
  sameLineNote: string;
  lines: { ref: string; text: string; names: InquiryName[] }[];
  books: { book: number; name: string; names: InquiryName[] }[];
};

export type DepthReveal = {
  depth: DepthId;
  reached: DepthId[];
  off: { id: DepthId; reveals: string }[];
  layers: LayerSetting[];
  inquiries: InquiryView[];
  ties: TieView | null;
  archive: { connected: boolean; tied: false; note: string };
  canonHref: '/canon';
};

export function depthRank(id: DepthId): number {
  return DEPTHS.indexOf(id);
}

export function parseDepth(value: unknown): DepthId {
  return typeof value === 'string' && (DEPTHS as readonly string[]).includes(value) ? value as DepthId : 'surface';
}

function orderNames(names: Iterable<InquiryName>): InquiryName[] {
  const present = new Set(names);
  return INQUIRY_NAMES.filter(name => present.has(name));
}

function hitsFor(hits: CanonHit[], name: InquiryName): CanonHit[] {
  return hits.filter(hit => hit.names.includes(name));
}

function bookCounts(hits: CanonHit[]): { book: number; name: string; lines: number }[] {
  const map = new Map<number, { book: number; name: string; lines: number }>();
  for (const hit of hits) {
    const row = map.get(hit.book) || { book: hit.book, name: hit.bookName, lines: 0 };
    row.lines += 1;
    map.set(hit.book, row);
  }
  return [...map.values()];
}

export function tieView(scan: CanonScan): TieView {
  const shared = scan.hits.filter(hit => hit.names.length > 1);
  const byBook = new Map<number, { book: number; name: string; names: Set<InquiryName> }>();
  for (const hit of scan.hits) {
    const row = byBook.get(hit.book) || { book: hit.book, name: hit.bookName, names: new Set<InquiryName>() };
    hit.names.forEach(name => row.names.add(name));
    byBook.set(hit.book, row);
  }
  const books = [...byBook.values()]
    .filter(row => row.names.size > 1)
    .map(row => ({ book: row.book, name: row.name, names: orderNames(row.names) }));
  return {
    sameLine: shared.length,
    sameLineNote: shared.length === 0
      ? 'No line in the texts on hand names two of these inquiries together.'
      : 'Lines that name more than one inquiry.',
    lines: shared.map(hit => ({
      ref: `${hit.bookName} ${hit.chapter}:${hit.verse}`,
      text: hit.text,
      names: orderNames(hit.names),
    })),
    books,
  };
}

export function revealAtDepth(scan: CanonScan, depth: DepthId, layers: LayerSetting[] = DEFAULT_LAYERS): DepthReveal {
  const byId = new Map(DEFAULT_LAYERS.map(layer => [layer.id, { ...layer }]));
  for (const layer of layers) {
    if (byId.has(layer.id)) byId.set(layer.id, layer);
  }
  const resolved = DEPTHS.map(id => byId.get(id)!);
  const rank = depthRank(depth);
  const reached = DEPTHS.filter(id => depthRank(id) <= rank && resolved.find(layer => layer.id === id)?.enabled);
  const off = resolved.filter(layer => depthRank(layer.id) <= rank && !layer.enabled).map(layer => ({ id: layer.id, reveals: layer.reveals }));
  const showHome = reached.includes('surface');
  const showOpened = reached.includes('opened');
  const showCanon = reached.includes('canon');
  const showTied = reached.includes('tied');
  const inquiries: InquiryView[] = INQUIRY_NAMES.map(name => {
    const home = homeBook(name, scan.books);
    const view: InquiryView = { name, group: INQUIRY_GROUP };
    if (showHome) view.home = home ? { book: home.n, name: home.name, hasText: home.hasText } : null;
    if (showOpened) {
      const named = hitsFor(scan.hits, name);
      view.lines = named.length;
      view.books = bookCounts(named);
    }
    if (showCanon) {
      const named = hitsFor(scan.hits, name);
      view.excerptTotal = named.length;
      view.excerpts = named.slice(0, EXCERPT_LIMIT).map(hit => ({
        ref: `${hit.bookName} ${hit.chapter}:${hit.verse}`,
        text: hit.text,
      }));
    }
    return view;
  });
  return {
    depth,
    reached,
    off,
    layers: resolved,
    inquiries: reached.length ? inquiries : [],
    ties: showTied ? tieView(scan) : null,
    archive: { connected: false, tied: false, note: ARCHIVE_NOT_CONNECTED },
    canonHref: '/canon',
  };
}
