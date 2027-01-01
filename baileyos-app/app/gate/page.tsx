import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { JsonLd } from '@/components/JsonLd';
import { GateSignIn } from '@/components/gate/GateSignIn';
import { MoonCycleBanner } from '@/components/gate/MoonCycleBanner';
import { SeatAsk } from '@/components/gate/SeatAsk';
import { LAUNCH_PATH, SUITE_COOKIE, humanNextPath, isMoonPath, moonReturnPath, roomLabel } from '@/lib/gate/policy';
import { isRestoredPage } from '@/lib/restored-pages/catalog';
import { readSeatAccess } from '@/lib/gate/seatStore';
import { readSuiteSession } from '@/lib/gate/session';
import { enabledAuthProviders } from '@/lib/suite/providers';
import { gateJsonLd } from '@/lib/seo/jsonld';
import { gatePageMetadata } from '@/lib/seo/metadata';
import { siteUrl } from '@/lib/seo/site';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = gatePageMetadata();

export default async function GatePage({ searchParams }: { searchParams?: { next?: string } }) {
  const next = humanNextPath(searchParams?.next) ?? LAUNCH_PATH;
  const moonNext = moonReturnPath(searchParams?.next);
  const roomName = roomLabel(next);
  const token = cookies().get(SUITE_COOKIE)?.value ?? '';
  const marker = cookies().get('baileyos_suite_signin')?.value ?? '';
  const session = token ? await readSuiteSession(token, marker) : null;
  const access = session ? await readSeatAccess(session.subject) : null;
  if (session && (access?.seated || isRestoredPage(next) || moonNext)) redirect(moonNext ?? next);
  const asking = Boolean(session && access && access.ready && !access.seated);
  return (
    <>
      <JsonLd data={gateJsonLd(siteUrl())} />
      <a className="skip" href="#main">Skip to main content</a>

      <header className="topbar">
        <div className="wrap">
          <a className="brand" href="#main" aria-label="BaileyOS home">
            <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
              <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="#0F1E35" stroke="#C9943A" strokeWidth="2" />
              <path d="M12 30V17a8 8 0 0 1 16 0v13" fill="none" stroke="#14A8AD" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M20 30V18" stroke="#E8B84B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span className="brand-name">BaileyOS</span>
          </a>
          <p className="org">SWAGG CONSULTING ·<br className="br-m" /> GRAND JUNCTION, CO</p>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-bg" aria-hidden="true">
            <svg viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" focusable="false">
              <defs>
                <radialGradient id="glow" cx="78%" cy="30%" r="60%">
                  <stop offset="0%" stopColor="#14A8AD" stopOpacity="0.22" />
                  <stop offset="55%" stopColor="#0D7377" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#0A1628" stopOpacity="0" />
                </radialGradient>
                <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
                  <path d="M48 0H0V48" fill="none" stroke="#F4F8FF" strokeOpacity="0.035" strokeWidth="1" />
                </pattern>
                <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0A1628" stopOpacity="0" />
                  <stop offset="100%" stopColor="#0A1628" stopOpacity="1" />
                </linearGradient>
              </defs>
              <rect width="1440" height="760" fill="url(#grid)" />
              <rect width="1440" height="760" fill="url(#glow)" />
              <g fill="none" stroke="#14A8AD" strokeOpacity="0.16" strokeWidth="1.5">
                <path d="M-40 640 C 200 560, 360 700, 620 600 S 1040 520, 1480 620" />
                <path d="M-40 680 C 220 600, 380 740, 640 640 S 1060 560, 1480 660" />
                <path d="M-40 720 C 240 640, 400 780, 660 680 S 1080 600, 1480 700" />
                <path d="M820 -40 C 900 120, 1120 80, 1180 240 S 1380 360, 1500 300" />
                <path d="M880 -40 C 960 140, 1160 110, 1230 260 S 1400 400, 1500 350" />
                <path d="M940 -40 C 1020 160, 1200 140, 1280 280 S 1420 440, 1500 400" />
              </g>
              <g fill="none" stroke="#C9943A" strokeOpacity="0.12" strokeWidth="1.5">
                <path d="M-40 600 C 180 520, 340 660, 600 560 S 1020 480, 1480 580" />
                <path d="M760 -40 C 840 100, 1080 50, 1130 220 S 1360 320, 1500 250" />
              </g>
              <rect width="1440" height="760" fill="url(#fade)" />
            </svg>
          </div>
          <div className="wrap">
            <div>
              <p className="eyebrow">{next === LAUNCH_PATH ? 'Welcome' : roomName}</p>
              <h1 id="hero-title">Bailey<span className="os">OS</span></h1>
              <p className="lede">An operating system where AI prepares and a human steward decides. Every source is shown.</p>
              <p className="lede">AI prepares the evidence. A named human decides. Nothing counts until the Steward says so.</p>
              <MoonCycleBanner initialNow={new Date().toISOString()} />
              {next !== LAUNCH_PATH && (
                isMoonPath(next) ? (
                  <div className="room-lock">
                    <p className="room-lock-title">The moon calendar is open to everyone.</p>
                    <p>Sign in to mark the days you showed up.</p>
                  </div>
                ) : (
                  <div className="room-lock">
                    <p className="room-lock-title">{roomName} is locked for now.</p>
                    <p>Sign in to continue. After that, you can ask the Steward for a seat. Nothing opens until the Steward says so.</p>
                  </div>
                )
              )}
              {asking ? <SeatAsk roomName={roomName} roomPath={next} initialStatus={access?.status ?? null} /> : <GateSignIn nextPath={next} providers={enabledAuthProviders()} />}
            </div>
            <div className="hero-art" aria-hidden="true">
              <svg viewBox="0 0 420 420" focusable="false">
                <defs>
                  <linearGradient id="arch" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E8B84B" />
                    <stop offset="100%" stopColor="#C9943A" />
                  </linearGradient>
                  <radialGradient id="door" cx="50%" cy="70%" r="60%">
                    <stop offset="0%" stopColor="#14A8AD" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#0F1E35" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle cx="210" cy="210" r="196" fill="none" stroke="#14A8AD" strokeOpacity="0.18" strokeWidth="1.5" />
                <circle cx="210" cy="210" r="176" fill="none" stroke="#C9943A" strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="2 10" />
                <path d="M96 372V196a114 114 0 0 1 228 0v176z" fill="#0F1E35" stroke="url(#arch)" strokeWidth="4" />
                <path d="M96 372V196a114 114 0 0 1 228 0v176z" fill="url(#door)" />
                <path d="M122 372V200a88 88 0 0 1 176 0v172" fill="none" stroke="#14A8AD" strokeOpacity="0.55" strokeWidth="2" />
                <path d="M210 372V206" stroke="#E8B84B" strokeOpacity="0.8" strokeWidth="2" />
                <circle cx="192" cy="292" r="5" fill="#E8B84B" />
                <circle cx="228" cy="292" r="5" fill="#E8B84B" />
                <path d="M60 372h300" stroke="#C9943A" strokeWidth="4" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </section>

        <section aria-labelledby="what-title">
          <div className="wrap">
            <div className="section-head">
              <p className="section-kicker">What it is</p>
              <h2 id="what-title">Three places inside BaileyOS</h2>
              <p className="section-intro">Each one has a simple job. Here is what each is for, in plain words.</p>
            </div>
            <div className="cards">
              <article className="card" aria-labelledby="ls-title">
                <div className="card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M4 5h16v11H8l-4 4z" /><path d="M8 9h8M8 12h5" /></svg>
                </div>
                <h3 id="ls-title">Landing Stone</h3>
                <p>Your private space for notes and your own Data Nest.</p>
                <ul>
                  <li>Kept 28 days.</li>
                  <li>Your notes stay yours.</li>
                </ul>
              </article>

              <article className="card" aria-labelledby="sa-title">
                <div className="card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M3 12h4l3-7 4 14 3-7h4" /></svg>
                </div>
                <span className="tag">SIGN-IN REQUIRED</span>
                <h3 id="sa-title">Signal Ark</h3>
                <p>A live signal view.</p>
                <a className="card-link" href="/signal-ark">Go to Signal Ark <span aria-hidden="true">&nbsp;&rarr;</span></a>
              </article>

              <article className="card" aria-labelledby="help-title">
                <div className="card-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" /><path d="M12 17h.01" /></svg>
                </div>
                <h3 id="help-title">Help</h3>
                <p>Answers four plain questions:</p>
                <ul>
                  <li>Where am I?</li>
                  <li>What was I doing?</li>
                  <li>What is my next step?</li>
                  <li>How do I get back?</li>
                </ul>
                <p>Always shows real people to call:</p>
                <ul className="help-lines">
                  <li><span className="who">Alzheimer&apos;s Association 24/7 Helpline</span><a href="tel:+18002723900">800-272-3900</a></li>
                  <li><span className="who">ADRC</span><a href="tel:+18442652372">1-844-265-2372</a></li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="steward-band" aria-labelledby="steward-title">
          <div className="wrap">
            <div className="steward">
              <div>
                <h2 id="steward-title">STEWARD AUTHORITY · SAMPLE · PENDING</h2>
                <blockquote className="verse" cite="Deuteronomy 6:9">&quot;And thou shalt write them upon the posts of thy house, and on thy gates.&quot;</blockquote>
                <p className="verse-ref">Deuteronomy 6:9 (KJV)</p>
                <p className="watch-title">Watch at the door</p>
                <ul className="watch">
                  <li><strong>Romans 8:28</strong>&quot;And we know that all things work together for good to them that love God, to them who are the called according to his purpose.&quot;</li>
                  <li><strong>Ezekiel 33:6</strong>&quot;But if the watchman see the sword come, and blow not the trumpet, and the people be not warned ... his blood will I require at the watchman’s hand.&quot;</li>
                  <li><strong>Psalm 81:3</strong>&quot;Blow up the trumpet in the new moon, in the time appointed, on our solemn feast day.&quot;</li>
                  <li><strong>Jude 1:4</strong>&quot;For there are certain men crept in unawares ...&quot;</li>
                </ul>
              </div>
              <div>
                <p className="watch-title" id="rules-title">The five rules</p>
                <ol className="rules" aria-labelledby="rules-title">
                  <li>The AI teaches nothing hidden.</li>
                  <li>Every source is shown.</li>
                  <li>Nothing moves up a tier or goes public without the Steward&apos;s say.</li>
                  <li>No automatic consensus.</li>
                  <li>Humans hold judgment; the Steward decides.</li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="how-title">
          <div className="wrap">
            <div className="section-head">
              <p className="section-kicker">Step by step</p>
              <h2 id="how-title">How decisions are made</h2>
            </div>
            <ol className="steps">
              <li className="step"><h3>AI prepares</h3><p>The AI gathers and prepares the work.</p></li>
              <li className="step"><h3>Sources shown</h3><p>Every source is shown, so a person can check it.</p></li>
              <li className="step"><h3>Watchman warns</h3><p>If something is wrong or missing, the watchman warns.</p></li>
              <li className="step"><h3>Steward decides</h3><p>Humans hold judgment; the Steward decides.</p></li>
            </ol>
          </div>
        </section>

        <section aria-labelledby="canon-title" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="canon">
              <div>
                <h2 id="canon-title">81 CANON</h2>
                <p>Free to read. No sign-in. It stays beside the gate.</p>
              </div>
              <a className="btn btn-secondary" href="/canon">Read the 81 Canon</a>
            </div>
            <p className="moon-link">
              <a href="/moon">Open the 28-day moon calendar</a>
              <span> Free to read. No sign-in needed.</span>
            </p>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <p>SWAGG Consulting LLC · Grand Junction, CO</p>
          <p>BaileyOS Ω gates are proprietary to SWAGG Consulting LLC. © 2026 SWAGG Consulting LLC. All rights reserved.</p>
        </div>
      </footer>
    </>
  );
}
