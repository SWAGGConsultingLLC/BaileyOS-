import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { MoonAttend } from '@/components/moon/MoonAttend';
import { MoonGlyph } from '@/components/moon/MoonGlyph';
import { MoonShare } from '@/components/moon/MoonShare';
import {
  MOON_BACK,
  MOON_DAY_OF,
  MOON_LOCKED_LABEL,
  MOON_OF_28,
  MOON_PAGE_TITLE,
  MOON_PLACE_LINE,
  MOON_SHARE_CYCLE,
  MOON_SIGNIN_LEAD,
  MOON_SIGNIN_LINK,
} from '@/lib/moon/copy';
import { formatMoonDate, moonDayView } from '@/lib/moon/cycle';
import { readMoonMember } from '@/lib/moon/member';
import { cleanShareName, moonDayPath, moonOgAlt, moonOgImagePath } from '@/lib/moon/share';
import { baileyosJsonLd } from '@/lib/seo/jsonld';
import { publicPageMetadata } from '@/lib/seo/metadata';
import { absoluteUrl, siteUrl } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

function parseDay(value: string): number | null {
  if (!/^[1-9][0-9]?$/.test(value)) return null;
  const day = Number(value);
  return day >= 1 && day <= 28 ? day : null;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: { n: string };
  searchParams?: { as?: string };
}): Promise<Metadata> {
  const day = parseDay(params.n);
  if (!day) return { title: MOON_PAGE_TITLE, robots: { index: false, follow: false } };
  const view = moonDayView(day);
  const name = cleanShareName(searchParams?.as);
  const origin = siteUrl();
  const path = name ? `${moonDayPath(day)}?as=${encodeURIComponent(name)}` : moonDayPath(day);
  const image = `${origin}${moonOgImagePath(day, name)}`;
  const title = `Day ${day} of 28: BaileyOS Free Moon Cycle in Grand Junction`;
  const description = view
    ? `Day ${day} of 28, ${formatMoonDate(view.isoDate)}. ${view.phase.name} on the BaileyOS free moon cycle calendar in Grand Junction, CO. One small prompt. Open to everyone to read.`
    : `Day ${day} of 28 on the BaileyOS free moon cycle calendar in Grand Junction, CO. One small prompt. Open to everyone to read, with no login needed.`;
  const meta = publicPageMetadata({
    title,
    description,
    path: moonDayPath(day),
    imageUrl: image,
    origin,
  });
  return {
    ...meta,
    alternates: { canonical: absoluteUrl(moonDayPath(day), origin) },
    openGraph: {
      ...meta.openGraph,
      title,
      description,
      url: absoluteUrl(path, origin),
      images: [{ url: image, width: 1200, height: 630, alt: moonOgAlt(day, view?.phase.name ?? 'Moon', name) }],
    },
    twitter: {
      ...meta.twitter,
      title,
      description,
    },
  };
}

export default async function MoonDayPage({
  params,
  searchParams,
}: {
  params: { n: string };
  searchParams?: { as?: string };
}) {
  const day = parseDay(params.n);
  if (!day) notFound();
  const view = moonDayView(day);
  if (!view) notFound();
  const member = await readMoonMember();
  const origin = siteUrl();
  const shareName = member?.displayName && member.displayName !== 'Member' ? member.displayName : null;
  void searchParams;

  return (
    <>
      <JsonLd data={baileyosJsonLd()} />
      <a className="skip" href="#main">Skip to main content</a>
      <header className="topbar">
        <div className="wrap">
          <a className="brand" href="/moon" aria-label="Moon calendar">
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
          <p className="kicker">{MOON_SHARE_CYCLE}</p>
          <h1>{MOON_DAY_OF} {day} {MOON_OF_28}</h1>
          <p className="lede">{formatMoonDate(view.isoDate)}</p>
          <p className="place">{view.phase.name}. {MOON_PLACE_LINE}</p>
          <MoonGlyph
            illumination={view.phase.illumination}
            waxing={view.phase.waxing}
            size={120}
            title={view.phase.name}
          />

          {view.unlocked ? (
            <section className="panel" aria-labelledby="prompt-title">
              <h2 id="prompt-title">Today's question</h2>
              <p className="lede">{view.prompt}</p>
              {member ? (
                <MoonAttend day={day} already={member.progress.days.includes(day)} />
              ) : (
                <>
                  <p>{MOON_SIGNIN_LEAD}</p>
                  <a className="btn btn-secondary" href={`/gate?next=${encodeURIComponent(`/moon/day/${day}`)}`}>{MOON_SIGNIN_LINK}</a>
                </>
              )}
              <MoonShare day={day} displayName={shareName} origin={origin} />
            </section>
          ) : (
            <section className="panel">
              <h2>{MOON_LOCKED_LABEL}</h2>
              <p>This prompt opens on {formatMoonDate(view.isoDate)}.</p>
              <MoonShare day={day} displayName={shareName} origin={origin} />
            </section>
          )}

          <p><a href="/moon">{MOON_BACK}</a></p>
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
