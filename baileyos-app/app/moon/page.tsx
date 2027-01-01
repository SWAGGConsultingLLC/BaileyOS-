import type { Metadata } from 'next';
import { JsonLd } from '@/components/JsonLd';
import { MoonCountdown } from '@/components/moon/MoonCountdown';
import { MoonEnochNote } from '@/components/moon/MoonEnochNote';
import { MoonGlyph } from '@/components/moon/MoonGlyph';
import {
  MOON_BADGE_EARNED,
  MOON_BADGE_LOCKED,
  MOON_BADGE_NAME,
  MOON_COUNTDOWN_LEAD,
  MOON_COUNTDOWN_TITLE,
  MOON_DAY_OF,
  MOON_DURING_TITLE,
  MOON_HEADLINE,
  MOON_KICKER,
  MOON_LEAD,
  MOON_LOCKED_LABEL,
  MOON_OF_28,
  MOON_PAGE_DESCRIPTION,
  MOON_PAGE_TITLE,
  MOON_PLACE_LINE,
  MOON_PROGRESS_EMPTY,
  MOON_PROGRESS_TITLE,
  MOON_SIGNIN_LEAD,
  MOON_SIGNIN_LINK,
  MOON_THANKS_LEAD,
  MOON_THANKS_TITLE,
  MOON_TODAY_LABEL,
} from '@/lib/moon/copy';
import { formatMoonDate, moonCalendar, moonCyclePhase, moonDayNumber } from '@/lib/moon/cycle';
import { readMoonMember } from '@/lib/moon/member';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata, versionedImageUrl } from '@/lib/seo/metadata';
import { siteUrl } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

const moonMeta = publicPageMetadata({
  title: MOON_PAGE_TITLE,
  description: MOON_PAGE_DESCRIPTION,
  path: '/moon',
  imagePath: '/moon/og?day=1',
});

export const metadata: Metadata = {
  ...moonMeta,
  robots: { index: true, follow: true },
  openGraph: {
    ...moonMeta.openGraph,
    images: [{ url: versionedImageUrl(`${siteUrl()}/moon/og?day=1`), width: 1200, height: 630, alt: 'BaileyOS free moon cycle' }],
  },
};

export default async function MoonPage() {
  const now = new Date();
  const phase = moonCyclePhase(now);
  const days = moonCalendar(now);
  const current = moonDayNumber(now);
  const member = await readMoonMember();
  const marked = new Set(member?.progress.days ?? []);

  return (
    <>
      <JsonLd data={baileyosJsonLd(siteUrl(), '/moon')} />
      <a className="skip" href="#main">Skip to main content</a>
      <header className="topbar">
        <div className="wrap">
          <a className="brand" href="/gate" aria-label="BaileyOS gate">
            <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
              <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="#0F1E35" stroke="#C9943A" strokeWidth="2" />
              <path d="M12 30V17a8 8 0 0 1 16 0v13" fill="none" stroke="#14A8AD" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M20 30V18" stroke="#E8B84B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span className="brand-name">BaileyOS</span>
          </a>
          <p className="org">SWAGG CONSULTING · GRAND JUNCTION, CO</p>
        </div>
      </header>

      <main id="main">
        <div className="wrap">
          <p className="kicker">{MOON_KICKER}</p>
          <h1>{MOON_HEADLINE}</h1>
          <p className="lede">{MOON_LEAD}</p>
          <p className="place">{MOON_PLACE_LINE}</p>

          {phase === 'before' ? (
            <section className="panel" aria-labelledby="countdown-title">
              <h2 id="countdown-title">{MOON_COUNTDOWN_TITLE}</h2>
              <p>{MOON_COUNTDOWN_LEAD}</p>
              <MoonCountdown initialNow={now.toISOString()} />
            </section>
          ) : null}

          {phase === 'during' && current ? (
            <section className="panel" aria-labelledby="today-title">
              <h2 id="today-title">{MOON_DURING_TITLE}</h2>
              <p>{MOON_DAY_OF} {current} {MOON_OF_28}</p>
              <a className="btn btn-primary" href={`/moon/day/${current}`}>Open today</a>
            </section>
          ) : null}

          {phase === 'after' ? (
            <section className="panel" aria-labelledby="thanks-title">
              <h2 id="thanks-title">{MOON_THANKS_TITLE}</h2>
              <p>{MOON_THANKS_LEAD}</p>
            </section>
          ) : null}

          {member ? (
            <section className="panel" aria-labelledby="progress-title">
              <h2 id="progress-title">{MOON_PROGRESS_TITLE}</h2>
              <p>
                {current ? `${MOON_DAY_OF} ${current} ${MOON_OF_28}. ` : ''}
                {member.progress.count} {member.progress.count === 1 ? 'day' : 'days'} marked.
              </p>
              {member.progress.days.length === 0 ? <p>{MOON_PROGRESS_EMPTY}</p> : (
                <ul className="progress-days">
                  {member.progress.days.map(day => <li key={day}>{day}</li>)}
                </ul>
              )}
              <p className="badge">{member.progress.badge ? MOON_BADGE_EARNED : `${MOON_BADGE_NAME}. ${MOON_BADGE_LOCKED}`}</p>
            </section>
          ) : (
            <section className="panel">
              <p>{MOON_SIGNIN_LEAD}</p>
              <a className="btn btn-secondary" href="/gate?next=%2Fmoon">{MOON_SIGNIN_LINK}</a>
            </section>
          )}

          <ol className="calendar" aria-label="28-day moon calendar">
            {days.map(day => {
              const label = day.unlocked
                ? `Day ${day.day}, ${formatMoonDate(day.isoDate)}, ${day.phase.name}`
                : `Day ${day.day}, ${MOON_LOCKED_LABEL}, ${formatMoonDate(day.isoDate)}`;
              const inner = (
                <>
                  <MoonGlyph illumination={day.phase.illumination} waxing={day.phase.waxing} size={36} title={day.phase.name} />
                  <span className="day-num">{day.day}</span>
                  <span className="day-phase">{day.today ? MOON_TODAY_LABEL : day.phase.name}</span>
                </>
              );
              const className = [
                'day-cell',
                day.unlocked ? '' : 'locked',
                day.today ? 'today' : '',
                marked.has(day.day) ? 'marked' : '',
              ].filter(Boolean).join(' ');
              return (
                <li key={day.day} style={{ listStyle: 'none' }}>
                  {day.unlocked ? (
                    <a className={className} href={`/moon/day/${day.day}`} aria-label={label}>{inner}</a>
                  ) : (
                    <div className={className} aria-label={label}>{inner}</div>
                  )}
                </li>
              );
            })}
          </ol>

          <MoonEnochNote />
        </div>
      </main>

      <footer>
        <div className="wrap">
          <p>SWAGG Consulting LLC · Grand Junction, CO</p>
        </div>
      </footer>
    </>
  );
}
