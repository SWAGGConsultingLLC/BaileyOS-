import { DEFAULT_CENTER, placeRelative } from '@/lib/landing-stone/compass';

/** Local frame: x east (km), y up (feet), z north (km). The origin is the default center only. */
export const SAMPLE_LABEL = 'SAMPLE';
export const ORIGIN_LABEL = 'Grand Junction, CO (origin)';
export const MESA_LABEL = 'Grand Mesa (illustrative)';
export const CORRIDOR_LABEL = 'I-70 corridor (illustrative)';
export const SYMBOLIC_LABEL = 'symbolic visualization layer — not physical altitudes';
export const AGL_MEANING = 'AGL is only the height above the terrain directly below.';
export const CONSENSUS_NOTE = 'Consensus requires Steward review. This view does not act.';
export const CENTER_NOTE = 'Exact device coordinates are never sent to a server. This view uses the default center only.';
export const GROUND_COLOR = '#121212';
export const GOLD = '#D4AF37';
export const AMBER_RED = '#C4482D';
export const ORIGIN_MSL_FT = 4593;
export const CAP_MSL_FT = 11000;
export const CAP_RELATIVE_FT = CAP_MSL_FT - ORIGIN_MSL_FT;
export const VERTICAL_EXAGGERATION = 3;
export const MESA_BEARING_DEG = 112;
export const MESA_RANGE_KM = 24;
export const CAP_RADIUS_KM = 10;
export const SHOULDER_KM = 2;

export const HEADING_STYLE = {
  kind: 'heading' as const,
  stroke: 'solid' as const,
  color: '#7ec8ff',
  width: 3,
};

export const HAZARD_STYLE = {
  kind: 'hazard' as const,
  stroke: 'dashed' as const,
  color: '#ff5a36',
  width: 2,
  dash: [7, 5] as const,
};

/** Symbolic tier heights in feet above the origin plane. Not MSL and not a physical altitude. */
const TIER_FT = [0, 8200, 10000, 11800, 13600] as const;

const KM_PER_DEG_LAT = 111.195;

export type Xyz = { x: number; y: number; z: number };

export type PlumbLine = {
  id: string;
  x: number;
  z: number;
  fromY: number;
  toY: number;
};

export type ConstellationNode = {
  id: string;
  name: string;
  tier: number;
  color: string;
  declaredBearing: number;
  bearing: number;
  distanceKm: number;
  position: Xyz;
  symbolicUpFt: number;
  terrainBelowFt: number;
  aglFt: number;
  plumb: PlumbLine;
};

export type HazardMark = {
  id: string;
  name: string;
  bearing: number;
  status: 'PLANNED' | 'SAMPLE';
  detail: string;
  style: typeof HAZARD_STYLE;
};

export type TerrainVertex = {
  eastKm: number;
  northKm: number;
  relativeFt: number;
  mslFt: number;
};

export type SampleCockpit = {
  sampleLabel: typeof SAMPLE_LABEL;
  groundColor: typeof GROUND_COLOR;
  symbolicLabel: typeof SYMBOLIC_LABEL;
  aglMeaning: typeof AGL_MEANING;
  consensusNote: typeof CONSENSUS_NOTE;
  centerNote: typeof CENTER_NOTE;
  verticalExaggeration: number;
  origin: {
    label: typeof ORIGIN_LABEL;
    position: Xyz;
    distanceKm: number;
    mslFt: number;
    relativeFt: number;
    name: string;
  };
  terrain: {
    label: typeof MESA_LABEL;
    originMslFt: number;
    capMslFt: number;
    capRelativeFt: number;
    cap: { eastKm: number; northKm: number; bearing: number; relativeFt: number; mslFt: number };
    cols: number;
    rows: number;
    vertices: TerrainVertex[];
  };
  corridor: {
    label: typeof CORRIDOR_LABEL;
    points: TerrainVertex[];
  };
  nodes: ConstellationNode[];
  heading: {
    bearing: number;
    status: 'SAMPLE';
    label: string;
    style: typeof HEADING_STYLE;
  };
  hazards: HazardMark[];
  ringsKm: number[];
};

export function formatFt(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function mesaCenter(): { eastKm: number; northKm: number } {
  const rad = (MESA_BEARING_DEG * Math.PI) / 180;
  return {
    eastKm: MESA_RANGE_KM * Math.sin(rad),
    northKm: MESA_RANGE_KM * Math.cos(rad),
  };
}

export function isOnCap(eastKm: number, northKm: number): boolean {
  const mesa = mesaCenter();
  return Math.hypot(eastKm - mesa.eastKm, northKm - mesa.northKm) <= CAP_RADIUS_KM;
}

/** Synthetic relief. Feet above the origin. The cap is flat; the origin valley is 0. */
export function terrainRelativeFt(eastKm: number, northKm: number): number {
  const mesa = mesaCenter();
  const range = Math.hypot(eastKm - mesa.eastKm, northKm - mesa.northKm);
  const valley = 140 * Math.sin(eastKm / 10) * Math.cos(northKm / 13);
  if (range <= CAP_RADIUS_KM) return CAP_RELATIVE_FT;
  if (range >= CAP_RADIUS_KM + SHOULDER_KM) return valley;
  const t = (range - CAP_RADIUS_KM) / SHOULDER_KM;
  const blend = t * t * (3 - 2 * t);
  return CAP_RELATIVE_FT * (1 - blend) + valley * blend;
}

function mslFt(relativeFt: number): number {
  return ORIGIN_MSL_FT + relativeFt;
}

function destination(bearing: number, distanceKm: number): { lat: number; lon: number } {
  const rad = (bearing * Math.PI) / 180;
  const northKm = distanceKm * Math.cos(rad);
  const eastKm = distanceKm * Math.sin(rad);
  const lat = DEFAULT_CENTER.lat + northKm / KM_PER_DEG_LAT;
  const lon = DEFAULT_CENTER.lon + eastKm / (KM_PER_DEG_LAT * Math.cos((DEFAULT_CENTER.lat * Math.PI) / 180));
  return { lat, lon };
}

function placeAnchor(bearing: number, distanceKm: number): { x: number; z: number; bearing: number; distanceKm: number } {
  const placed = placeRelative(DEFAULT_CENTER, destination(bearing, distanceKm));
  if (!placed) throw new Error('sample anchor did not place');
  const rad = (placed.bearing * Math.PI) / 180;
  return {
    x: Math.round(placed.distanceKm * Math.sin(rad) * 1000) / 1000,
    z: Math.round(placed.distanceKm * Math.cos(rad) * 1000) / 1000,
    bearing: placed.bearing,
    distanceKm: placed.distanceKm,
  };
}

function buildTerrain(): SampleCockpit['terrain'] {
  const span = 44;
  const step = 2;
  const vertices: TerrainVertex[] = [];
  let cols = 0;
  for (let north = -span; north <= span; north += step) {
    let rowCols = 0;
    for (let east = -span; east <= span; east += step) {
      const relativeFt = terrainRelativeFt(east, north);
      vertices.push({ eastKm: east, northKm: north, relativeFt, mslFt: mslFt(relativeFt) });
      rowCols += 1;
    }
    cols = rowCols;
  }
  const rows = cols === 0 ? 0 : vertices.length / cols;
  const cap = mesaCenter();
  return {
    label: MESA_LABEL,
    originMslFt: ORIGIN_MSL_FT,
    capMslFt: CAP_MSL_FT,
    capRelativeFt: CAP_RELATIVE_FT,
    cap: {
      eastKm: cap.eastKm,
      northKm: cap.northKm,
      bearing: MESA_BEARING_DEG,
      relativeFt: CAP_RELATIVE_FT,
      mslFt: CAP_MSL_FT,
    },
    cols,
    rows,
    vertices,
  };
}

function buildCorridor(): SampleCockpit['corridor'] {
  const trace: [number, number][] = [
    [-32, 2],
    [-20, 1.2],
    [-10, 0.6],
    [0, 0.3],
    [10, 2.2],
    [20, 6],
    [32, 11],
    [42, 14],
  ];
  return {
    label: CORRIDOR_LABEL,
    points: trace.map(([eastKm, northKm]) => {
      const relativeFt = terrainRelativeFt(eastKm, northKm);
      return { eastKm, northKm, relativeFt, mslFt: mslFt(relativeFt) };
    }),
  };
}

const NODE_SPECS: { id: string; name: string; declaredBearing: number; rangeKm: number; tier: 1 | 2 | 3 | 4; color: string }[] = [
  { id: 'steward-origin', name: 'Steward Origin', declaredBearing: 180, rangeKm: 8, tier: 1, color: GOLD },
  { id: 'kimi-verification', name: 'Kimi Verification', declaredBearing: 45, rangeKm: 16, tier: 2, color: AMBER_RED },
  { id: 'grok-execution', name: 'Grok Execution', declaredBearing: 90, rangeKm: 36, tier: 3, color: AMBER_RED },
  { id: 'signal-ark-hash-chain', name: 'Signal Ark / Landing Stone hash chain', declaredBearing: 315, rangeKm: 12, tier: 4, color: GOLD },
];

function buildNodes(): ConstellationNode[] {
  return NODE_SPECS.map((spec) => {
    const anchor = placeAnchor(spec.declaredBearing, spec.rangeKm);
    const symbolicUpFt = TIER_FT[spec.tier];
    const terrainBelowFt = terrainRelativeFt(anchor.x, anchor.z);
    const agl = symbolicUpFt - terrainBelowFt;
    return {
      id: spec.id,
      name: spec.name,
      tier: spec.tier,
      color: spec.color,
      declaredBearing: spec.declaredBearing,
      bearing: anchor.bearing,
      distanceKm: anchor.distanceKm,
      position: { x: anchor.x, y: symbolicUpFt, z: anchor.z },
      symbolicUpFt,
      terrainBelowFt,
      aglFt: agl,
      plumb: {
        id: `${spec.id}-plumb`,
        x: anchor.x,
        z: anchor.z,
        fromY: symbolicUpFt,
        toY: terrainBelowFt,
      },
    };
  });
}

export function buildSampleCockpit(): SampleCockpit {
  const placed = placeRelative(DEFAULT_CENTER, { lat: DEFAULT_CENTER.lat, lon: DEFAULT_CENTER.lon });
  if (!placed || placed.distanceKm !== 0) throw new Error('the default center did not sit on the origin');
  return {
    sampleLabel: SAMPLE_LABEL,
    groundColor: GROUND_COLOR,
    symbolicLabel: SYMBOLIC_LABEL,
    aglMeaning: AGL_MEANING,
    consensusNote: CONSENSUS_NOTE,
    centerNote: CENTER_NOTE,
    verticalExaggeration: VERTICAL_EXAGGERATION,
    origin: {
      label: ORIGIN_LABEL,
      position: { x: 0, y: 0, z: 0 },
      distanceKm: placed.distanceKm,
      mslFt: ORIGIN_MSL_FT,
      relativeFt: 0,
      name: DEFAULT_CENTER.name,
    },
    terrain: buildTerrain(),
    corridor: buildCorridor(),
    nodes: buildNodes(),
    heading: {
      bearing: 85,
      status: 'SAMPLE',
      label: 'SAMPLE heading',
      style: HEADING_STYLE,
    },
    hazards: [
      { id: 'nws', name: 'NWS', bearing: 120, status: 'PLANNED', detail: 'sample bearing only', style: HAZARD_STYLE },
      { id: 'usgs', name: 'USGS', bearing: 30, status: 'PLANNED', detail: 'sample bearing only', style: HAZARD_STYLE },
      { id: 'cotrip', name: 'CoTrip', bearing: 210, status: 'PLANNED', detail: 'sample bearing only', style: HAZARD_STYLE },
      { id: 'drift', name: 'Drift', bearing: 100, status: 'SAMPLE', detail: 'sample drift bearing', style: HAZARD_STYLE },
    ],
    ringsKm: [8, 16, 24, 32, 40],
  };
}
