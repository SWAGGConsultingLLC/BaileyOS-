'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserSupabase, suiteSupabase } from '@/lib/supabaseBrowser';
import { AccountPanel } from '@/components/AccountPanel';
import { ActiveQuestion } from '@/components/brew/ActiveQuestion';
import { BrewLockup } from '@/components/BrewLockup';
import { BrewLogo } from '@/components/BrewLogo';
import { LinkedInButton } from '@/components/LinkedInButton';
import { SuiteEntrance } from '@/components/SuiteEntrance';
import { SuiteIdentity } from '@/components/SuiteIdentity';
import { BREW_RETURN_KEY, CHECKIN_RETURN, MAP_RETURN, QUESTION_PROMPT } from '@/lib/brew/question001';
import { linkedInReturnInProgress, prepareSuiteHref } from '@/components/SuiteEntrance';
import { rememberTappedSuiteFlow } from '@/lib/suite/flow';
import { linkedInProviderState, suiteConfig, suiteReturnTarget } from '@/lib/suite/verify';
import { legacyNeighborhoodHex, type MapViewBox } from '@/lib/neighborhood';
import type { NeighborhoodPin } from '@/components/MapView';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="h-[340px]" /> });

type Mine = { h3: string; placement_id: number; link_token: string; linked?: boolean; show_linkedin?: boolean };
const MINE_KEY = 'baileyos_mine_v1', TOKEN_KEY = 'baileyos_device_v1';

function storedMine(value: unknown): Mine | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as { h3?: unknown; band_km?: unknown; sector?: unknown; placement_id?: unknown; link_token?: unknown; linked?: unknown; show_linkedin?: unknown };
  let h3 = typeof row.h3 === 'string' ? row.h3 : '';
  if (!h3 && typeof row.band_km === 'number' && typeof row.sector === 'number') h3 = legacyNeighborhoodHex(row.band_km, row.sector);
  if (!h3 || typeof row.placement_id !== 'number' || typeof row.link_token !== 'string') return null;
  return { h3, placement_id: row.placement_id, link_token: row.link_token, linked: row.linked === true, show_linkedin: row.show_linkedin === true };
}

function deviceToken(): string {
  try {
    let t = localStorage.getItem(TOKEN_KEY);
    if (!t) { t = crypto.randomUUID() + crypto.randomUUID(); localStorage.setItem(TOKEN_KEY, t); }
    return t;
  } catch { return crypto.randomUUID() + crypto.randomUUID(); }
}

export default function Home() {
  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodPin[]>([]);
  const [phones, setPhones] = useState<number | null>(0);
  const [zoomIn, setZoomIn] = useState(false);
  const [focusHex, setFocusHex] = useState<string | null>(null);
  const boundsRef = useRef<MapViewBox | null>(null);
  const [mine, setMine] = useState<Mine | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [session, setSession] = useState<string | null>(null);
  const [suiteSignedIn, setSuiteSignedIn] = useState(false);
  const [showLinkedIn, setShowLinkedIn] = useState(false);
  const [checkinHref, setCheckinHref] = useState<string | null>(null);
  const [linkedInSoon, setLinkedInSoon] = useState(false);
  const resumed = useRef(false);
  const onAccessToken = useCallback((token: string | null) => setSession(token), []);
  const onSuiteStatus = useCallback((status: { recorded: boolean } | null) => {
    const signedIn = status?.recorded === true;
    setSuiteSignedIn(signedIn);
    if (!signedIn) setShowLinkedIn(false);
  }, []);
  const sb = browserSupabase();

  const load = useCallback(async (box?: MapViewBox) => {
    const view = box ?? boundsRef.current;
    if (!view) return;
    boundsRef.current = view;
    const q = new URLSearchParams({
      west: view.west.toFixed(2), south: view.south.toFixed(2), east: view.east.toFixed(2), north: view.north.toFixed(2),
    });
    try {
      const r = await fetch(`/api/placements?${q}`, { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      setNeighborhoods(Array.isArray(j.neighborhoods) ? j.neighborhoods : []);
      setPhones(typeof j.phones === 'number' ? j.phones : null);
      setZoomIn(j.zoom_in === true);
    } catch { /* the map keeps the last neighborhoods it could read */ }
  }, []);
  const onBounds = useCallback((box: MapViewBox) => { void load(box); }, [load]);

  useEffect(() => {
    const target = suiteReturnTarget(window.location.href);
    if (target) window.location.replace(target);
  }, []);

  useEffect(() => {
    if (suiteSignedIn || linkedInReturnInProgress(window.location.href)) return;
    const config = suiteConfig();
    if (!config) { setLinkedInSoon(true); return; }
    let cancel = false;
    linkedInProviderState(config).then(async state => {
      if (cancel) return;
      if (state === 'soon') { setLinkedInSoon(true); return; }
      const result = await prepareSuiteHref(window.location.origin + '/suite');
      if (cancel) return;
      if ('href' in result) setCheckinHref(result.href);
      else setLinkedInSoon(true);
    }).catch(() => { if (!cancel) setLinkedInSoon(true); });
    return () => { cancel = true; };
  }, [suiteSignedIn]);

  useEffect(() => {
    if (resumed.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkin') !== '1') return;
    resumed.current = true;
    params.delete('checkin');
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', next);
    share();
  }, []);

  useEffect(() => {
    try {
      const saved = storedMine(JSON.parse(localStorage.getItem(MINE_KEY) || 'null'));
      if (saved) { setMine(saved); setFocusHex(saved.h3); }
    } catch { /* a stored pin that cannot be read stays off the map */ }
    load(); const i = setInterval(load, 30000); return () => clearInterval(i);
  }, [load]);

  const saveMine = (m: Mine | null) => { setMine(m); try { m ? localStorage.setItem(MINE_KEY, JSON.stringify(m)) : localStorage.removeItem(MINE_KEY); } catch {} };

  function share() {
    if (!navigator.geolocation) { setMsg('Location is not available in this browser.'); return; }
    setBusy(true); setMsg('Finding your place…');
    navigator.geolocation.getCurrentPosition(async pos => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const showProfile = suiteSignedIn && showLinkedIn;
        if (showProfile) {
          const client = suiteSupabase();
          if (client) {
            const { data } = await client.auth.getSession();
            if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
          }
        }
        const r = await fetch('/api/place', {
          method: 'POST', headers,
          body: JSON.stringify({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy_m: pos.coords.accuracy, device_token: deviceToken(), timestamp: Date.now(), show_linkedin: showProfile })
        });
        const j = await r.json();
        if (!r.ok) setMsg(j.error || 'Could not place you.');
        else if (typeof j.h3 === 'string' && typeof j.placement_id === 'number' && typeof j.link_token === 'string') {
          saveMine({ h3: j.h3, placement_id: j.placement_id, link_token: j.link_token, show_linkedin: j.shared_profile === true, linked: mine?.linked });
          setFocusHex(j.h3);
          setShowLinkedIn(j.shared_profile === true);
          setMsg(j.status === 'duplicate'
            ? (j.shared_profile ? 'Your place is already counted. Your name and photo are on this check-in.' : 'Your place is already counted')
            : 'Placed.');
          await load();
        } else setMsg('Could not place you.');
      } catch { setMsg('Network error. Nothing was recorded.'); }
      setBusy(false);
    }, err => { setBusy(false); setMsg(err.code === 1 ? 'Location permission denied. Nothing was recorded.' : 'Could not get a position.'); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  async function removeLinkedIn() {
    if (!mine) return;
    const r = await fetch('/api/place', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ placement_id: mine.placement_id, link_token: mine.link_token }),
    });
    if (!r.ok) { setMsg('Could not remove the name and photo.'); return; }
    saveMine({ ...mine, show_linkedin: false });
    setShowLinkedIn(false);
    setMsg('Your name and photo were removed. The check-in stays on the map without them.');
    await load();
  }

  async function linkCall(method: 'POST' | 'DELETE') {
    if (!mine || !session) return;
    const r = await fetch('/api/link', { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session}` },
      body: method === 'POST' ? JSON.stringify({ placement_id: mine.placement_id, link_token: mine.link_token }) : undefined });
    if (r.ok) { saveMine({ ...mine, linked: method === 'POST' }); setMsg(method === 'POST' ? 'Linked to your desk.' : 'Unlinked.'); }
    else setMsg('Could not update the link.');
  }

  return (
    <main className="mx-auto max-w-xl">
      <div className="sticky top-0 z-30 border-b border-gray-800 bg-black px-4 py-3">
        {suiteSignedIn ? <SuiteIdentity onStatus={onSuiteStatus} /> : (
          <div>
            <BrewLockup>
              {checkinHref ? (
                <LinkedInButton href={checkinHref} label="Check in with LinkedIn" onClick={() => sessionStorage.setItem(BREW_RETURN_KEY, MAP_RETURN)} />
              ) : linkedInSoon ? (
                <p className="text-sm text-gray-100" role="status">LinkedIn sign-in is not available right now. Use email instead.</p>
              ) : (
                <p className="text-sm text-gray-300" role="status">Preparing LinkedIn sign-in…</p>
              )}
            </BrewLockup>
            <p className="mt-1 text-sm text-gray-200">Sign in to drop your pin</p>
            <a className="inline-flex min-h-11 items-center text-sm text-gray-300 underline" href="#member-account">Use email instead</a>
          </div>
        )}
      </div>
      <div className="px-4 pb-8 pt-4">
      <p className="text-sm font-semibold text-gray-300">SWAGG Consulting</p>
      <div className="mt-2 text-sm font-bold tracking-[0.35em] text-cyanx">BAILEYOS</div>
      <h1 className="mt-3 text-4xl font-extrabold text-white">Show up. Get placed.</h1>
      <p className="mt-2 text-gray-400">BaileyOS is a community map by SWAGG Consulting. People can share roughly where they are, and they can join 360° Brewing questions. An account is optional and does not place you on the map.</p>
      <section className="mt-5 rounded-2xl border border-[#C9943A]/50 p-4" aria-labelledby="signal-fish-heading">
        <h2 id="signal-fish-heading" className="text-lg font-semibold text-white">Signal Fish</h2>
        <p className="mt-2 text-gray-300">Free memory game. Watch the orbiting fish, then tap the colors back in order. No login needed.</p>
        <a className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-[#C9943A] px-4 font-semibold text-black" href="/fish">Play Signal Fish</a>
      </section>
      <section className="mt-5 rounded-2xl border border-gray-800 p-4" aria-labelledby="canon-search-heading">
        <h2 id="canon-search-heading" className="text-lg font-semibold text-white">Signal Ark and the 81 Canon</h2>
        <p className="mt-2 text-gray-300">Signal Ark is a free Bible search. The Canon reader has text for 68 of 81 books. This is an independent reader, not an official church site.</p>
        <p className="mt-4 flex flex-wrap gap-3">
          <a className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" href="/signal-ark">Open Signal Ark</a>
          <a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="https://os.swaggconsulting.com/canon/">Read the 81 Canon</a>
          <a className="inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="https://os.swaggconsulting.com/canon/enoch/">Book of Enoch</a>
        </p>
      </section>
      <ActiveQuestion />
      <section className="mt-5 rounded-2xl border border-gray-800 p-4" aria-labelledby="question-001-heading">
        <BrewLogo size={64} />
        <h2 id="question-001-heading" className="mt-3 text-lg font-semibold text-white">Question #001</h2>
        <p className="mt-2 text-gray-300">{QUESTION_PROMPT}</p>
        <a className="mt-4 inline-flex min-h-12 items-center rounded-lg bg-white px-4 font-semibold text-black" href="/brew/q/001">Answer Question #001</a>
      </section>

      <div className="mt-5 overflow-hidden rounded-2xl border-2 border-goldx/70"><MapView neighborhoods={neighborhoods} mine={mine} focusHex={focusHex} frameKey={frameKey} onBounds={onBounds} /></div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button onClick={() => setFrameKey(k => k + 1)} className="text-xs font-bold tracking-widest text-cyanx">Frame my area</button>
        <span className="text-right text-xs tracking-widest text-gray-500">{zoomIn ? 'Zoom in to count phones' : `Phones on this map: ${phones ?? 0}`}</span>
      </div>
      <div className="mt-1 text-2xl font-bold text-white">{mine ? 'Your area is one neighborhood, about 2.5 km across.' : 'No area shared yet'}</div>
      <p className="mt-1 text-gray-400">Nothing is saved until you tap Share my place. The browser asks for your location only then.</p>

      {suiteSignedIn ? (
        <button onClick={share} disabled={busy} className="mt-5 w-full rounded-full bg-cyanx py-4 text-lg font-bold text-black disabled:opacity-60">Share my place</button>
      ) : (
        <>
          {checkinHref ? (
            <a href={checkinHref} aria-label="Check in with LinkedIn" onClick={() => { rememberTappedSuiteFlow(checkinHref); sessionStorage.setItem(BREW_RETURN_KEY, CHECKIN_RETURN); }} className="mt-5 flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-[#0A66C2] px-4 py-4 text-lg font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Check in with LinkedIn</a>
          ) : linkedInSoon ? (
            <p className="mt-5 text-sm text-gray-200" role="status">LinkedIn sign-in is not available right now. Use email instead.</p>
          ) : (
            <p className="mt-5 text-sm text-gray-300" role="status">Preparing LinkedIn sign-in…</p>
          )}
          <p className="mt-2 text-center text-sm text-gray-300">This signs you in with LinkedIn, then asks for your location.</p>
          <button type="button" onClick={share} disabled={busy} className="mt-1 min-h-11 w-full text-sm text-gray-400 underline">Continue without signing in</button>
        </>
      )}
      {suiteSignedIn && (
        <label className="mt-3 flex min-h-11 items-start gap-2 text-sm text-gray-200">
          <input type="checkbox" checked={showLinkedIn} onChange={event => setShowLinkedIn(event.target.checked)} />
          <span>Show my LinkedIn profile with my check-in. This stays off until you turn it on. It adds the name and photo from your LinkedIn sign-in. A profile link is added only when LinkedIn provides one.</span>
        </label>
      )}
      {suiteSignedIn && mine?.show_linkedin && (
        <button type="button" onClick={removeLinkedIn} className="mt-2 min-h-11 font-semibold text-gray-300 underline">Remove my name and photo</button>
      )}
      <p className="mt-2 text-xs text-gray-500">A neighborhood appears after 3 different phones check in there in the last 7 days. The same phone counts once. Exact coordinates are not saved. A name and photo appear only when that person turns them on and the neighborhood meets that crowd.</p>
      <SuiteEntrance onSignedIn={setSuiteSignedIn} />
      <div id="member-account">
        <AccountPanel client={sb} onAccessToken={onAccessToken} deferProfile={suiteSignedIn} />
      </div>
      {session && mine && (
        <div className="mt-3">
          <button onClick={() => linkCall(mine.linked ? 'DELETE' : 'POST')} className="w-full rounded-full border border-goldx/60 py-3 font-semibold text-goldx">
            {mine.linked ? 'Unlink my placement from my desk' : 'Link my placement to my desk (optional)'}
          </button>
          <p className="mt-2 text-xs text-gray-400">This stays on the map. It saves your latest pin to the email account signed in here. It does not open 360° Brewing.</p>
        </div>
      )}
      {msg && <p className="mt-3 text-sm text-gray-300">{msg}</p>}
      <footer className="mt-10 border-t border-gray-800 py-6 text-center text-sm leading-6 text-gray-500">
        <p>BaileyOS is a <a className="inline-flex min-h-11 items-center px-1 font-semibold text-gray-300 underline" href="https://www.swaggconsulting.com" target="_blank" rel="noopener noreferrer">SWAGG Consulting</a> project.</p>
        <p className="mt-2"><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="/data-nest">Data Nest</a> is local overwatch for Grand Junction and I-70.</p>
        <p className="mt-2"><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="/age-gate">Age Gate</a></p>
        <p><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="/drone">Drone continuity</a></p>
        <p><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="/fish">Signal Fish</a>. Free memory game. No login needed.</p>
        <p><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="/signal-ark">Signal Ark</a>. Free Bible search.</p>
        <p><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="https://os.swaggconsulting.com/canon/">81 Canon</a>. 68 of 81 books have text.</p>
        <p><a className="inline-flex min-h-11 items-center px-1 font-semibold text-cyanx underline" href="https://os.swaggconsulting.com/canon/enoch/">Book of Enoch</a></p>
      </footer>
      </div>
    </main>
  );
}
