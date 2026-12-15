import React from 'react';

export type LayerRow = { id: string; enabled: boolean; reveals: string };

export type PanelReport = {
  connected: boolean;
  saved?: boolean;
  migration: string;
  notice: string | null;
  places: Record<string, string>;
  layers: LayerRow[];
  inquiries: {
    name: string;
    group: string;
    home?: { book: number; name: string; hasText: boolean } | null;
    lines?: number;
    books?: { book: number; name: string; lines: number }[];
    excerpts?: { ref: string; text: string }[];
    excerptTotal?: number;
  }[];
  ties: {
    sameLine: number;
    sameLineNote: string;
    books: { book: number; name: string; names: string[] }[];
  } | null;
  archive: { connected: boolean; tied: boolean; note: string };
  retention: string;
};

export function StewardPanel(props: {
  message: string;
  report: PanelReport | null;
  draft: LayerRow[];
  onDraft: (layers: LayerRow[]) => void;
  onSave: () => void;
  saving: boolean;
}) {
  const { message, report, draft, onDraft, onSave, saving } = props;
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm font-bold tracking-widest text-[#C9943A]">SIGNAL ARK</p>
      <h1 className="mt-2 text-3xl font-bold">Steward depth</h1>
      <p className="mt-4 text-lg text-gray-200">Steward is a server grant for this sign-in. A name does not grant it.</p>
      {message && <p className="mt-4 text-lg text-amber-100" role="alert">{message}</p>}
      {report && (
        <div className="mt-6 space-y-8 text-gray-200">
          {report.notice && <p className="text-lg text-amber-100" role="status">{report.notice}</p>}
          <section aria-labelledby="layer-controls">
            <h2 id="layer-controls" className="text-xl font-semibold text-white">Layer controls</h2>
            <p className="mt-2">Turn a layer on or off, and edit what that layer reveals. A save is refused until the layer table is connected.</p>
            <ul className="mt-4 space-y-4">
              {draft.map(layer => (
                <li key={layer.id} className="rounded-2xl border border-gray-800 px-4 py-3">
                  <p className="font-semibold text-white">{layer.id}</p>
                  <p className="text-sm text-gray-300">{report.places[layer.id]}</p>
                  <label className="mt-3 flex min-h-12 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={layer.enabled}
                      onChange={event => onDraft(draft.map(item => item.id === layer.id ? { ...item, enabled: event.target.checked } : item))}
                    />
                    <span>{layer.enabled ? 'On' : 'Off'}</span>
                  </label>
                  <label className="mt-2 block">
                    <span className="text-sm text-gray-300">What this layer reveals</span>
                    <textarea
                      className="mt-1 w-full rounded-xl border border-gray-700 bg-black px-3 py-2 text-white"
                      rows={2}
                      maxLength={240}
                      value={layer.reveals}
                      onChange={event => onDraft(draft.map(item => item.id === layer.id ? { ...item, reveals: event.target.value } : item))}
                    />
                  </label>
                </li>
              ))}
            </ul>
            <button type="button" className="mt-4 inline-flex min-h-12 items-center rounded-full bg-white px-4 font-semibold text-black disabled:opacity-50" onClick={onSave} disabled={saving || draft.length === 0}>
              {saving ? 'Saving' : 'Save layer controls'}
            </button>
            <p className="mt-3 text-sm text-gray-400">Migration waiting on approval: {report.migration}</p>
          </section>
          <section aria-labelledby="inquiries">
            <h2 id="inquiries" className="text-xl font-semibold text-white">Inquiries</h2>
            <ul className="mt-3 space-y-4">
              {report.inquiries.map(item => (
                <li key={item.name}>
                  <p className="font-semibold text-white">{item.group} · {item.name}</p>
                  {item.home === null && <p>No canon book carries this name.</p>}
                  {item.home && !item.home.hasText && <p>{item.home.name} is book {item.home.book}. It has no text in this canon.</p>}
                  {item.home && item.home.hasText && <p>{item.home.name} is book {item.home.book} and has a text.</p>}
                  {typeof item.lines === 'number' && <p>{item.lines} lines in the texts on hand name {item.name}.</p>}
                  {item.books && item.books.length > 0 && (
                    <ul className="mt-1 space-y-1 text-sm">
                      {item.books.map(book => <li key={book.book}>{book.name} · {book.lines}</li>)}
                    </ul>
                  )}
                  {typeof item.excerptTotal === 'number' && <p>{item.excerptTotal} lines name {item.name}. {(item.excerpts || []).length} shown.</p>}
                  {(item.excerpts || []).map(line => <p key={line.ref} className="mt-1 text-sm"><span className="text-white">{line.ref}</span> {line.text}</p>)}
                </li>
              ))}
            </ul>
          </section>
          {report.ties && (
            <section aria-labelledby="ties">
              <h2 id="ties" className="text-xl font-semibold text-white">Tied evidence</h2>
              <p className="mt-2">{report.ties.sameLineNote}</p>
              {report.ties.books.length === 0 ? <p>No book in the texts on hand names more than one of these inquiries.</p> : (
                <ul className="mt-2 space-y-1">
                  {report.ties.books.map(book => <li key={book.book}>{book.name} · {book.names.join(', ')}</li>)}
                </ul>
              )}
            </section>
          )}
          <section aria-labelledby="archive-link">
            <h2 id="archive-link" className="text-xl font-semibold text-white">Archive</h2>
            <p className="mt-2">{report.archive.note}</p>
          </section>
          <p className="text-sm text-gray-400">{report.retention}</p>
        </div>
      )}
      <a className="mt-8 inline-flex min-h-12 items-center font-semibold text-cyan-300 underline" href="/signal-ark">Back to Signal Ark</a>
    </main>
  );
}
