/**
 * Lunar phase from a standard Meeus algorithm.
 * Sun: Astronomical Algorithms, ch. 25 (low precision).
 * Moon: Astronomical Algorithms, ch. 47, truncated table 47.A.
 * Phase names come from the computed elongation, never from a hardcoded calendar.
 */

const DEG = Math.PI / 180;

export type MoonPhaseName =
  | 'New moon'
  | 'Waxing crescent'
  | 'First quarter'
  | 'Waxing gibbous'
  | 'Full moon'
  | 'Waning gibbous'
  | 'Last quarter'
  | 'Waning crescent';

export type MoonPhase = {
  elongation: number;
  illumination: number;
  waxing: boolean;
  name: MoonPhaseName;
  ageDays: number;
};

function sind(degrees: number): number {
  return Math.sin(degrees * DEG);
}

function norm360(degrees: number): number {
  let value = degrees % 360;
  if (value < 0) value += 360;
  return value;
}

export function julianDate(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

function centuries(jd: number): number {
  return (jd - 2451545.0) / 36525;
}

/** Apparent ecliptic longitude of the sun, degrees. Meeus ch. 25. */
export function sunEclipticLongitude(T: number): number {
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sind(M)
    + (0.019993 - 0.000101 * T) * sind(2 * M)
    + 0.000289 * sind(3 * M);
  return norm360(L0 + C);
}

const MOON_LONGITUDE_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774],
  [2, 0, -1, 0, 1274027],
  [2, 0, 0, 0, 658314],
  [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793],
  [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322],
  [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923],
  [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383],
  [2, 0, 0, -2, 15327],
  [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675],
  [0, 0, 3, 0, 10034],
  [4, 0, -2, 0, 8548],
  [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766],
  [1, 0, -1, 0, -5163],
  [1, 1, 0, 0, 4987],
  [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861],
  [2, 0, -3, 0, 3665],
  [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602],
  [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348],
  [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120],
  [0, 2, 0, 0, -2069],
  [2, -2, -1, 0, 2048],
  [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595],
  [4, -1, -1, 0, 1215],
  [0, 0, 2, 2, -1110],
  [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810],
  [4, -1, -2, 0, 759],
  [0, 2, -1, 0, -713],
  [2, 2, -1, 0, -700],
  [2, 1, -2, 0, 691],
  [2, -1, 0, -2, 596],
  [4, 0, 1, 0, 549],
  [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520],
  [1, 0, -2, 0, -487],
  [2, 1, 0, -2, -399],
  [0, 0, 2, -2, -381],
  [1, 1, 1, 0, 351],
  [3, 0, -2, 0, -340],
  [4, 0, -3, 0, 330],
  [2, -1, 2, 0, 327],
  [0, 2, 1, 0, -323],
  [1, 1, -1, 0, 299],
  [2, 0, 3, 0, 294],
];

/** Ecliptic longitude of the moon, degrees. Meeus ch. 47, truncated table 47.A. */
export function moonEclipticLongitude(T: number): number {
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + (T * T * T) / 538841 - (T * T * T * T) / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + (T * T * T) / 545868 - (T * T * T * T) / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + (T * T * T) / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + (T * T * T) / 69699 - (T * T * T * T) / 14712000;
  const F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - (T * T * T) / 3526000 + (T * T * T * T) / 863310000;
  let sum = 0;
  for (const [d, m, mp, f, coef] of MOON_LONGITUDE_TERMS) {
    sum += coef * sind(d * D + m * M + mp * Mp + f * F);
  }
  return norm360(Lp + sum / 1e6);
}

export function moonElongation(date: Date): number {
  const T = centuries(julianDate(date));
  return norm360(moonEclipticLongitude(T) - sunEclipticLongitude(T));
}

export function moonIllumination(elongation: number): number {
  return (1 - Math.cos(elongation * DEG)) / 2;
}

export function moonPhaseName(elongation: number): MoonPhaseName {
  const angle = norm360(elongation);
  if (angle < 22.5 || angle >= 337.5) return 'New moon';
  if (angle < 67.5) return 'Waxing crescent';
  if (angle < 112.5) return 'First quarter';
  if (angle < 157.5) return 'Waxing gibbous';
  if (angle < 202.5) return 'Full moon';
  if (angle < 247.5) return 'Waning gibbous';
  if (angle < 292.5) return 'Last quarter';
  return 'Waning crescent';
}

export function moonPhaseAt(date: Date): MoonPhase {
  const elongation = moonElongation(date);
  return {
    elongation,
    illumination: moonIllumination(elongation),
    waxing: elongation < 180,
    name: moonPhaseName(elongation),
    ageDays: (elongation / 360) * 29.530588853,
  };
}
