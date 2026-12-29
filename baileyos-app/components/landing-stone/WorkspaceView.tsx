'use client';

import React, { useState } from 'react';
import { HandoverBrief } from '@/components/landing-stone/HandoverBrief';
import { HandoverEditor } from '@/components/landing-stone/HandoverEditor';
import type { HandoverFields, HandoverView } from '@/lib/landing-stone/handover';
import { terrainImageUrl } from '@/lib/landing-stone/compass';
import { memberFrame, memberFrameNote, type MemberFrame } from '@/lib/landing-stone/memberFrame';

export type WorkspaceStep = { id: string; name: string; mark: string; href?: string; reason?: string };
export type WorkspaceSeat = {
  seat: string;
  filled: boolean;
  provider: string | null;
  status: string;
  source: string;
  vote: string;
};
export type WorkspaceTag = { id: string; name: string; enabled: boolean };
export type WorkspaceWitnessEntry = {
  sequence: number | null;
  record: string | null;
  previous: string | null;
  ruling: string | null;
  created: string | null;
};
export type PrivateItemView = { id: number; title: string; body: string; updatedAt?: string };
export type NestPinView = { id: number; feedId: string; title: string; sourceName: string; sourceUrl: string; issuedAt?: string | null };
export type NestFeedView = { id: string; layer?: string; title: string; summary?: string; sourceName: string; sourceUrl: string; issuedAt?: string | null };
export type PrivateNestView = {
  ready?: boolean;
  empty?: boolean;
  place?: { label: string; lat: number; lon: number } | null;
  pins?: NestPinView[];
  note?: string;
  feeds?: NestFeedView[];
  fetchedAt?: string | null;
  feedNote?: string;
};

export type WorkspaceDeck = {
  space?: 'steward' | 'private';
  location?: string;
  canon?: { href?: string; price?: string; signIn?: boolean; logging?: boolean };
  corridor?: WorkspaceStep[];
  landing?: { source?: string; mark?: string; reason?: string; activated?: boolean; consensus?: string; consensusNote?: string };
  seats?: WorkspaceSeat[];
  availableTags?: WorkspaceTag[];
  witness?: { source?: string; mark?: string; reason?: string; entries?: WorkspaceWitnessEntry[] } | null;
  steward?: boolean;
  panel?: { writable?: boolean; acts?: string[]; note?: string } | null;
  handover?: HandoverView | null;
  handoverEditor?: { writable?: boolean; note?: string } | null;
  items?: PrivateItemView[];
  empty?: boolean;
  ready?: boolean;
  nest?: PrivateNestView;
  frame?: MemberFrame;
  note?: string;
};

export const FALLBACK_STEPS: WorkspaceStep[] = [
  { id: 'canon', name: '81 Canon', mark: 'linked', href: 'https://os.swaggconsulting.com/canon' },
  { id: 'signal-ark', name: 'Signal Ark', mark: 'linked', href: '/signal-ark' },
  { id: 'landing-stone', name: 'Landing Stone', mark: 'SAMPLE · PENDING' },
  { id: 'type-check', name: 'Type Check', mark: 'PENDING' },
  { id: 'replay-validation', name: 'Replay Validation', mark: 'PENDING' },
  { id: 'witness-log', name: 'Witness Log', mark: 'PENDING' },
  { id: 'independent-verification', name: 'Independent Verification', mark: 'PENDING' },
  { id: 'steward-review', name: 'Steward Review', mark: 'PENDING', reason: 'Only Brian decides.' },
];

const TAP = 'btn min-h-12';

function Fold(props: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <details className="fold">
      <summary>
        <span>
          {props.title}
          <span className="hint">{props.hint}</span>
        </span>
      </summary>
      <div className="fold-body">{props.children}</div>
    </details>
  );
}

export function WorkspaceView(props: {
  deck: WorkspaceDeck | null;
  note: string;
  handoverNote: string;
  savingHandover: boolean;
  onStewardAct: (act: string) => void;
  onSaveHandover: (fields: HandoverFields) => void;
  onSavePrivateItem?: (fields: { title: string; body: string }) => void;
  savingPrivate?: boolean;
  privateNote?: string;
  onSaveNestPlace?: (place: { label: string; lat: number; lon: number }) => void;
  onClearNestPlace?: () => void;
  onPinNestFeed?: (feed: NestFeedView) => void;
  onUnpinNestFeed?: (pinId: number) => void;
  onFindNestPlace?: (query: string) => Promise<{ label: string; lat: number; lon: number } | { error: string }>;
  savingNest?: boolean;
  nestNote?: string;
}) {
  const deck = props.deck;
  if (deck && deck.steward !== true) {
    return (
      <PrivateSpaceView
        deck={deck}
        note={props.note}
        saving={props.savingPrivate === true}
        privateNote={props.privateNote || ''}
        onSave={props.onSavePrivateItem}
        onSaveNestPlace={props.onSaveNestPlace}
        onClearNestPlace={props.onClearNestPlace}
        onPinNestFeed={props.onPinNestFeed}
        onUnpinNestFeed={props.onUnpinNestFeed}
        onFindNestPlace={props.onFindNestPlace}
        savingNest={props.savingNest === true}
        nestNote={props.nestNote || ''}
      />
    );
  }
  const steps = deck?.corridor?.length ? deck.corridor : FALLBACK_STEPS;
  const landing = deck?.landing;
  const seats = deck?.seats || [];
  const witness = deck?.witness;
  const steward = deck?.steward === true;
  const handover = deck?.handover || null;
  const location = deck?.location || 'Grand Junction, CO';
  const shownSeats = seats.length ? seats : [1, 2, 3, 4].map((n) => ({
    seat: String(n).padStart(2, '0'),
    filled: false,
    provider: null,
    status: 'SAMPLE · PENDING',
    source: 'SAMPLE',
    vote: 'no vote recorded',
  }));
  const filledSeats = shownSeats.filter((seat) => seat.filled).length;
  const vacantSeats = shownSeats.length - filledSeats;
  const hereIndex = Math.max(0, steps.findIndex((step) => step.id === 'landing-stone'));
  const pathHint = `81st fold corridor, ${steps.length} steps. You are at step ${hereIndex + 1}.`;
  const seatHint = `Four seats. ${filledSeats} filled, ${vacantSeats} vacant.`;
  const witnessHint = `${witness?.mark || 'PENDING'}. ${witness?.reason || 'no ruling records yet'}`;
  const nextAction = handover?.stored && handover.nextAction
    ? handover.nextAction
    : 'PENDING. Nothing is filled in from sample text.';

  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      <header className="topbar">
        <div className="wrap">
          <a className="brand" href="#main" aria-label="BaileyOS">
            <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
              <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="#0F1E35" stroke="#C9943A" strokeWidth="2" />
              <path d="M12 30V17a8 8 0 0 1 16 0v13" fill="none" stroke="#14A8AD" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M20 30V18" stroke="#E8B84B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span className="brand-name">BaileyOS</span>
          </a>
          <p className="org">SWAGG CONSULTING<br />{location}</p>
        </div>
      </header>

      <main id="main" className="wrap">
        <p className="eyebrow">#LANDINGSTONE, OPERATION RED ROBIN</p>
        <h1>Shared workspace</h1>
        <p className="sub">The lights inform. The steward decides.</p>
        {!deck ? <p className="load-note" role="status">{props.note}</p> : null}

        <ul className="status" aria-label="Current status">
          <li>
            <span className="k">Landing Stone</span>
            <span className="v">{landing?.mark || 'SAMPLE · PENDING'}</span>
          </li>
          <li>
            <span className="k">Consensus</span>
            <span className="v">{landing?.consensus || 'PENDING'}</span>
          </li>
          <li>
            <span className="k">Witness Log</span>
            <span className="v">{witness?.mark || 'PENDING'}</span>
          </li>
        </ul>

        <section className="card next" aria-label="Next single action">
          <p className="kicker">Next single action</p>
          <p className="action">{nextAction}</p>
          <p className="note">
            From Shared Handover Brief{handover?.version ? `, version ${handover.version}` : ''}. AI prepares. Steward ABSCS81 decides.
          </p>
        </section>

        <HandoverBrief handover={handover} />

        <Fold title="The path" hint={pathHint}>
          <ol className="steps" aria-label="Linear corridor">
            {steps.map((step, index) => (
              <li
                key={step.id}
                className={step.id === 'landing-stone' ? 'here min-h-12' : 'min-h-12'}
                aria-current={step.id === 'landing-stone' ? 'step' : undefined}
              >
                <span className="n">{String(index + 1).padStart(2, '0')}</span>
                <span>
                  {step.href ? (
                    <a className="min-h-12" href={step.href}>{step.name}</a>
                  ) : (
                    <span>{step.name}</span>
                  )}
                  {step.reason ? <><br /><span className="small">{step.reason}</span></> : null}
                </span>
                <span className={step.mark.startsWith('LIVE') ? 'pill live' : 'pill'}>{step.mark}</span>
              </li>
            ))}
          </ol>
          <p className="note">Steward Review is the only step where anything is decided.</p>
        </Fold>

        <Fold title="AI seats" hint={seatHint}>
          <p className="note">Provider tags come from the live slot list. Vacant seats stay vacant. No vote is invented.</p>
          <ul className="seats">
            {shownSeats.map((seat) => (
              <li key={seat.seat} className="min-h-12">
                <span className="small">Seat {seat.seat}, {seat.source}</span>
                <br />
                <span className="who">{seat.filled && seat.provider ? seat.provider : 'vacant'}</span>
                <br />
                <span className="small">{seat.status}. {seat.vote}</span>
              </li>
            ))}
          </ul>
          {(deck?.availableTags || []).length > 0 && (
            <div>
              <p className="label">Available provider tags, not seated:</p>
              <ul className="plain">
                {deck?.availableTags?.map((tag) => (
                  <li key={tag.id}>{tag.name}{tag.enabled ? '' : ', disabled'}</li>
                ))}
              </ul>
            </div>
          )}
        </Fold>

        <Fold title="Witness Log" hint={witnessHint}>
          <p className="text">{witness?.mark || 'PENDING'}</p>
          <p className="text">{witness?.reason || 'no ruling records yet'}</p>
          <p className="small">Source {witness?.source || 'SAMPLE'}</p>
          {(witness?.entries || []).length === 0 ? (
            <p className="text">PENDING. The log is empty. Nothing is activated from this page.</p>
          ) : (
            <ul className="plain">
              {witness?.entries?.map((entry, index) => (
                <li key={`${entry.record || 'row'}-${index}`}>
                  <p>seq {entry.sequence ?? 'none'}</p>
                  <p>record {entry.record || 'not available'}</p>
                  <p>previous {entry.previous || 'none'}</p>
                  <p>ruling {entry.ruling || 'not available'}</p>
                  <p>created {entry.created || 'not available'}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="note">Each record, when stored, shows its sequence, record hash, previous hash, ruling, and created time.</p>
        </Fold>

        <Fold title="Steward Review" hint="Review, Hold, Stand Down, and edit the brief.">
          <p className="text">AI prepares. Steward ABSCS81 decides.</p>
          {!steward && <p className="text">Steward only. LinkedIn sign-in alone does not open this panel.</p>}
          {steward && deck?.panel && (
            <>
              <p className="note">{deck.panel.note}</p>
              <div className="acts">
                {(['review', 'hold', 'stand_down'] as const).map((act) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => props.onStewardAct(act)}
                    className={`${TAP} btn-secondary`}
                  >
                    {act === 'stand_down' ? 'Stand Down' : act === 'hold' ? 'Hold' : 'Review'}
                  </button>
                ))}
              </div>
              <p className="note">NO ACTIVE VETO is not a decision. This panel does not write to the database or the chain.</p>
            </>
          )}
          {deck ? <p className="note" role="status">{props.note}</p> : null}
          <HandoverEditor
            handover={handover}
            steward={steward}
            saving={props.savingHandover}
            note={props.handoverNote}
            onSave={props.onSaveHandover}
          />
        </Fold>

        <Fold title="Other rooms" hint="Canon, Signal Ark, Landing Stone, cockpit, report.">
          <nav className="rooms" aria-label="Workspace rooms">
            <a className="min-h-12" href="https://os.swaggconsulting.com/canon">81 Canon · $0.00 · no sign-in</a>
            <a className="min-h-12" href="/signal-ark">Signal Ark</a>
            <a className="min-h-12" href="/landing-stone">Landing Stone</a>
            <a className="min-h-12" href="/landing-stone/cockpit">Steward cockpit</a>
            <a className="min-h-12" href="/steward">Steward report</a>
          </nav>
        </Fold>

        <Fold title="More status detail" hint="Sources and notes behind the three lights above.">
          <p className="label">Shared Landing Stone state</p>
          <p className="text">{landing?.mark || 'SAMPLE · PENDING'}. {landing?.reason || 'Waiting for the ruling log.'} Source {landing?.source || 'SAMPLE'}.</p>
          <p className="text">Consensus {landing?.consensus || 'PENDING'}. {landing?.consensusNote || 'Sign-in does not activate the Landing Stone or mark consensus.'}</p>
          <p className="note">Sign-in does not activate the Landing Stone or mark consensus.</p>
        </Fold>
      </main>

      <footer><div className="wrap">SWAGG Consulting LLC, Grand Junction, CO</div></footer>
    </>
  );
}

function PrivateSpaceView(props: {
  deck: WorkspaceDeck;
  note: string;
  saving: boolean;
  privateNote: string;
  onSave?: (fields: { title: string; body: string }) => void;
  onSaveNestPlace?: (place: { label: string; lat: number; lon: number }) => void;
  onClearNestPlace?: () => void;
  onPinNestFeed?: (feed: NestFeedView) => void;
  onUnpinNestFeed?: (pinId: number) => void;
  onFindNestPlace?: (query: string) => Promise<{ label: string; lat: number; lon: number } | { error: string }>;
  savingNest: boolean;
  nestNote: string;
}) {
  const items = props.deck.items || [];
  const nest = props.deck.nest;
  const feeds = nest?.feeds || [];
  const pins = nest?.pins || [];
  const frame = props.deck.frame || memberFrame(nest?.place || null);
  const location = props.deck.location || frame.label;
  return (
    <>
      <a className="skip" href="#main">Skip to main content</a>
      <header className="topbar">
        <div className="wrap">
          <a className="brand" href="#main" aria-label="BaileyOS">
            <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
              <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill="#0F1E35" stroke="#C9943A" strokeWidth="2" />
              <path d="M12 30V17a8 8 0 0 1 16 0v13" fill="none" stroke="#14A8AD" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M20 30V18" stroke="#E8B84B" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <span className="brand-name">BaileyOS</span>
          </a>
          <p className="org">SWAGG CONSULTING<br />{location}</p>
        </div>
      </header>
      <main id="main" className="wrap">
        <p className="eyebrow">#LANDINGSTONE, OPERATION RED ROBIN</p>
        <h1>Your private space</h1>
        <p className="sub">Only you can see what you keep here. Other members cannot open it.</p>
        {items.length === 0 ? (
          <section className="card" aria-label="Empty private space">
            <p className="action">{props.deck.note || 'Nothing is here yet. This is your private Landing Stone space. Other members cannot see it.'}</p>
          </section>
        ) : (
          <ul className="plain private-items">
            {items.map(item => (
              <li key={item.id} className="card">
                <p className="kicker">{item.title}</p>
                <p className="text">{item.body}</p>
              </li>
            ))}
          </ul>
        )}
        <section className="card" aria-label="Your Data Nest">
          <p className="kicker">Your Data Nest</p>
          <p className="text">{nest?.note || 'Your Data Nest is empty. Save your own place to see live weather, roads, and quakes for that area. Other members cannot see your nest.'}</p>
          <p className="note">Pins stay for 28 days. Older pins are removed when your nest is opened or changed.</p>
          <NestPlaceForm
            place={nest?.place || null}
            saving={props.savingNest}
            onSave={props.onSaveNestPlace}
            onClear={props.onClearNestPlace}
            onFind={props.onFindNestPlace}
          />
          <section className="card" aria-label="Your corridor">
            <p className="kicker">Your corridor</p>
            <p className="text">{memberFrameNote(frame)}</p>
            <p className="small">Map, weather, conditions, and nearby data use {frame.label}, coarsened to 2 decimals.</p>
            <img
              className="corridor-map"
              src={terrainImageUrl(frame.lat, frame.lon)}
              alt={`Map around ${frame.label}`}
            />
            <p className="note">
              <a href="/data-nest">Open Data Nest</a>
              {' · '}
              <a href="/ui-view">Open 3D compass</a>
              {' · '}
              <a href="/landing-stone/cockpit">Open cockpit</a>
            </p>
          </section>
          <p className="label">LIVE DATA{nest?.fetchedAt ? ` · ${nest.fetchedAt}` : ''}</p>
          {nest?.feedNote ? <p className="note">{nest.feedNote}</p> : null}
          {feeds.length === 0 ? (
            <p className="text">No live feed rows are showing yet.</p>
          ) : (
            <ul className="plain private-items">
              {feeds.slice(0, 8).map(feed => (
                <li key={feed.id} className="card">
                  <p className="kicker">LIVE DATA</p>
                  <p className="text">{feed.title}</p>
                  <p className="small">{feed.sourceName}{feed.issuedAt ? ` · ${feed.issuedAt}` : ''}</p>
                  <a className="min-h-12" href={feed.sourceUrl}>{feed.sourceName}</a>
                  <button className={`${TAP} btn-secondary`} type="button" disabled={props.savingNest} onClick={() => props.onPinNestFeed?.(feed)}>
                    Pin to my nest
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pins.length > 0 && (
            <>
              <p className="label">Your pins</p>
              <ul className="plain private-items">
                {pins.map(pin => (
                  <li key={pin.id} className="card">
                    <p className="text">{pin.title}</p>
                    <p className="small">{pin.sourceName}{pin.issuedAt ? ` · ${pin.issuedAt}` : ''}</p>
                    <button className={`${TAP} btn-secondary`} type="button" disabled={props.savingNest} onClick={() => props.onUnpinNestFeed?.(pin.id)}>
                      Unpin
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {props.nestNote ? <p className="note" role="status">{props.nestNote}</p> : null}
        </section>
        <section className="card" aria-label="Add a private note">
          <p className="kicker">Add a note</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const title = String(new FormData(form).get('title') || '');
              const body = String(new FormData(form).get('body') || '');
              props.onSave?.({ title, body });
            }}
          >
            <label htmlFor="private-title">Title</label>
            <input id="private-title" name="title" maxLength={160} />
            <label htmlFor="private-body">Note</label>
            <textarea id="private-body" name="body" maxLength={800} rows={4} />
            <button className={`${TAP} btn-secondary`} type="submit" disabled={props.saving}>
              {props.saving ? 'Saving' : 'Save to my space'}
            </button>
          </form>
          {props.privateNote ? <p className="note" role="status">{props.privateNote}</p> : null}
          <p className="note" role="status">{props.note}</p>
        </section>
        <nav className="rooms" aria-label="Workspace rooms">
          <a className="min-h-12" href="https://os.swaggconsulting.com/canon">81 Canon · $0.00 · no sign-in</a>
          <a className="min-h-12" href="/landing-stone">Landing Stone</a>
        </nav>
      </main>
      <footer><div className="wrap">SWAGG Consulting LLC, Grand Junction, CO</div></footer>
    </>
  );
}

function NestPlaceForm(props: {
  place: { label: string; lat: number; lon: number } | null;
  saving: boolean;
  onSave?: (place: { label: string; lat: number; lon: number }) => void;
  onClear?: () => void;
  onFind?: (query: string) => Promise<{ label: string; lat: number; lon: number } | { error: string }>;
}) {
  const [query, setQuery] = useState(props.place?.label || '');
  const [found, setFound] = useState<{ label: string; lat: number; lon: number } | null>(props.place);
  const [note, setNote] = useState('');

  async function findPlace() {
    setNote('Looking up that place.');
    const result = await props.onFind?.(query);
    if (!result || 'error' in result) {
      setFound(null);
      setNote(result && 'error' in result ? result.error : 'That place could not be found.');
      return;
    }
    setFound(result);
    setQuery(result.label);
    setNote('Place found. Save it to your nest. The server keeps a coarsened area only.');
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setNote('This phone cannot share a location. Type a city or area instead.');
      return;
    }
    setNote('Waiting for you to allow location.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const label = query.trim() || 'My location';
        setFound({ label, lat: pos.coords.latitude, lon: pos.coords.longitude });
        setNote('Location allowed. Save it to your nest. The server keeps a coarsened area only.');
      },
      () => setNote('Location was not allowed. Type a city or area instead.'),
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 },
    );
  }

  return (
    <div>
      {props.place ? (
        <p className="note">Saved place: {props.place.label}. The server keeps a coarsened area only.</p>
      ) : null}
      <label htmlFor="nest-place">City or area</label>
      <input id="nest-place" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} />
      <div className="acts">
        <button className={`${TAP} btn-secondary`} type="button" disabled={props.saving} onClick={() => { void findPlace(); }}>
          Find place
        </button>
        <button className={`${TAP} btn-secondary`} type="button" disabled={props.saving} onClick={useMyLocation}>
          Use my location
        </button>
        <button
          className={`${TAP} btn-secondary`}
          type="button"
          disabled={props.saving || !found}
          onClick={() => found && props.onSave?.(found)}
        >
          {props.saving ? 'Saving' : 'Save my place'}
        </button>
        {props.place ? (
          <button className={`${TAP} btn-secondary`} type="button" disabled={props.saving} onClick={() => props.onClear?.()}>
            Remove my place
          </button>
        ) : null}
      </div>
      {note ? <p className="note" role="status">{note}</p> : null}
    </div>
  );
}
