import React from 'react';
import {
  MOON_ENOCH_CITATIONS,
  MOON_ENOCH_DRIFT,
  MOON_ENOCH_HEADING,
  MOON_ENOCH_JANUARY,
  MOON_ENOCH_MONTHS,
  MOON_ENOCH_SOON,
  MOON_ENOCH_SOON_LABEL,
  MOON_ENOCH_SOURCE,
  MOON_ENOCH_STEWARD,
  MOON_ENOCH_YEAR,
  moonEnochCitationLabel,
  type MoonEnochCitation,
} from '@/lib/moon/enoch';

function citationByVerse(chapter: number, verse: number): MoonEnochCitation {
  const found = MOON_ENOCH_CITATIONS.find(item => item.chapter === chapter && item.verse === verse);
  if (!found) throw new Error(`Missing 1 Enoch ${chapter}:${verse}`);
  return found;
}

function EnochQuote({ item }: { item: MoonEnochCitation }) {
  return (
    <blockquote className="enoch-quote">
      <p>{item.quote}</p>
      <p className="enoch-cite">
        <a href={item.href}>{moonEnochCitationLabel(item)}</a>
        <span> R. H. Charles, 1913</span>
      </p>
    </blockquote>
  );
}

export function MoonEnochNote() {
  return (
    <section className="panel enoch-note" aria-labelledby="enoch-title">
      <h2 id="enoch-title">{MOON_ENOCH_HEADING}</h2>
      <p>{MOON_ENOCH_YEAR}</p>
      <EnochQuote item={citationByVerse(74, 12)} />
      <EnochQuote item={citationByVerse(82, 6)} />
      <EnochQuote item={citationByVerse(75, 2)} />
      <p>{MOON_ENOCH_MONTHS}</p>
      <EnochQuote item={citationByVerse(78, 16)} />
      <EnochQuote item={citationByVerse(79, 4)} />
      <p>{MOON_ENOCH_DRIFT}</p>
      <EnochQuote item={citationByVerse(74, 13)} />
      <EnochQuote item={citationByVerse(74, 14)} />
      <EnochQuote item={citationByVerse(80, 4)} />
      <p>{MOON_ENOCH_STEWARD}</p>
      <p>{MOON_ENOCH_JANUARY}</p>
      <p className="enoch-soon">
        <strong>{MOON_ENOCH_SOON_LABEL}.</strong> {MOON_ENOCH_SOON}
      </p>
      <p className="enoch-source">{MOON_ENOCH_SOURCE}</p>
    </section>
  );
}
