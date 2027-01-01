/**
 * Cited explainer for the public moon calendar.
 * Quotes are verbatim from R. H. Charles, The Book of Enoch (1913).
 */

export const MOON_ENOCH_HEADING = 'What Enoch says about the moon';

export const MOON_ENOCH_SOURCE =
  'Quotes are from R. H. Charles, The Book of Enoch (1913), the public-domain text used by the 81 Canon.';

export const MOON_ENOCH_YEAR =
  "Enoch's year is 364 days, which is 52 weeks. That is 360 days, plus four set days at the four quarters of the year.";

export const MOON_ENOCH_MONTHS =
  "The moon's months run 29 and 30 days. Six months of each length make a 354-day moon year.";

export const MOON_ENOCH_DRIFT =
  'Because 364 minus 354 is 10, the moon falls about 10 days behind the sun each year. In 3 years that is 30 days, in 5 years 50 days, and in 8 years 80 days.';

export const MOON_ENOCH_STEWARD =
  "This 28-day calendar follows the Steward's own 28-day rule. It does not follow Enoch's month length.";

export const MOON_ENOCH_JANUARY =
  'In this January 2027 cycle, one new moon falls on January 7 at 1:24 PM MST, and one full moon falls on January 22 at 5:17 AM MST.';

export const MOON_ENOCH_SOON_LABEL = 'Coming soon';

export const MOON_ENOCH_SOON =
  "An Enoch calendar that follows his 364-day year, starting at the spring equinox, marking the four set days, and showing the moon's drift beside it.";

export const MOON_ENOCH_CANON_BASE = 'https://os.swaggconsulting.com/canon/enoch';

export type MoonEnochCitation = {
  chapter: number;
  verse: number;
  quote: string;
  href: string;
};

function citation(chapter: number, verse: number, quote: string): MoonEnochCitation {
  return {
    chapter,
    verse,
    quote,
    href: `${MOON_ENOCH_CANON_BASE}/${chapter}/`,
  };
}

export const MOON_ENOCH_CITATIONS = [
  citation(
    74,
    12,
    'And the sun and the stars bring in all the years exactly, so that they do not advance or delay their position by a single day unto eternity; but complete the years with perfect justice in 364 days.',
  ),
  citation(
    82,
    6,
    '...one in the first portal and one in the third, and one in the fourth and one in the sixth, and the year is completed in three hundred and sixty-four days.',
  ),
  citation(75, 2, 'And owing to them men go wrong therein'),
  citation(
    78,
    16,
    'And in the time of her going out she appears for three months (of) thirty days each, and for three months she appears (of) twenty-nine each.',
  ),
  citation(
    79,
    4,
    '...till one hundred and seventy-seven days are accomplished: reckoned according to weeks, twenty-five (weeks) and two days.',
  ),
  citation(
    74,
    13,
    'In 3 years there are 1,092 days, and in 5 years 1,820 days, so that in 8 years there are 2,912 days.',
  ),
  citation(
    74,
    14,
    'For the moon alone the days amount in 3 years to 1,062 days, and in 5 years she falls 50 days behind',
  ),
  citation(80, 4, 'And the moon shall alter her order, And not appear at her time.'),
] as const;

export function moonEnochCitationLabel(item: MoonEnochCitation): string {
  return `1 Enoch ${item.chapter}:${item.verse}`;
}
